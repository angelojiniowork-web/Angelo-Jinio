import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  getNpcVoiceProfile,
  buildTtsCacheKey,
  formatVoiceLineForTts,
} from './src/game/npcVoices.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared Gemini client initialized strictly on the server
function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// In-memory audio cache so repeated lines play back instantaneously
interface CachedAudio {
  audioBase64: string;
  mimeType: string;
  voiceName: string;
  modelUsed: string;
}
const ttsCache = new Map<string, CachedAudio>();
const ttsInFlight = new Map<string, Promise<CachedAudio>>();
const MAX_CACHE_SIZE = 100;
const DISK_CACHE_DIR = path.join(os.tmpdir(), 'arky-tts-cache');

const TTS_MODEL_PRIORITY = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-2.5-flash-preview-tts',
] as const;

function getDiskCachePath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
  return path.join(DISK_CACHE_DIR, `${hash}.json`);
}

async function readDiskCache(cacheKey: string): Promise<CachedAudio | null> {
  try {
    const raw = await fs.readFile(getDiskCachePath(cacheKey), 'utf8');
    const parsed = JSON.parse(raw) as CachedAudio;
    if (parsed && typeof parsed.audioBase64 === 'string' && parsed.audioBase64.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeDiskCache(cacheKey: string, value: CachedAudio): Promise<void> {
  try {
    await fs.mkdir(DISK_CACHE_DIR, { recursive: true });
    await fs.writeFile(getDiskCachePath(cacheKey), JSON.stringify(value), 'utf8');
  } catch {
    // non-fatal disk cache write failure
  }
}

function isRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { status?: number; code?: number; message?: string };
  if (errObj.status === 429 || errObj.code === 429) return true;
  const msg = errObj.message || String(error);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('quota');
}

function extractRetryAfterSeconds(error: unknown): number {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const match = msg.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (match) {
    return Math.max(3, Math.min(30, Math.ceil(Number(match[1]))));
  }
  return 12;
}

function ensureWavAudio(
  base64Data: string,
  mimeType: string
): { audioBase64: string; mimeType: string } {
  const bytes = Buffer.from(base64Data, 'base64');
  const isRiffWav =
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WAVE';

  if (isRiffWav) {
    return { audioBase64: base64Data, mimeType: 'audio/wav' };
  }

  const lowerMime = mimeType.toLowerCase();
  if (lowerMime.includes('pcm') || lowerMime.includes('l16') || !lowerMime.includes('wav')) {
    const rateMatch = mimeType.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = bytes.length;

    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + dataSize, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16); // PCM subchunk size
    header.writeUInt16LE(1, 20); // PCM format
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(dataSize, 40);

    return {
      audioBase64: Buffer.concat([header, bytes]).toString('base64'),
      mimeType: 'audio/wav',
    };
  }

  return { audioBase64: base64Data, mimeType: mimeType || 'audio/wav' };
}

async function synthesizeWithBestModel(
  ai: GoogleGenAI,
  text: string,
  speaker: string
): Promise<CachedAudio> {
  const profile = getNpcVoiceProfile(speaker);
  let lastError: unknown;
  let rateLimitError: unknown;

  for (const model of TTS_MODEL_PRIORITY) {
    const supportsSpeechMetadata = model.startsWith('gemini-3.8-');
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              supportsSpeechMetadata
                ? {
                    text,
                    speechMetadata: {
                      style: profile.style,
                    },
                  }
                : {
                    text,
                  },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: profile.voiceName,
              },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inlineData?.data) {
        throw new Error(`No audio data returned by ${model}.`);
      }

      const normalized = ensureWavAudio(
        inlineData.data,
        inlineData.mimeType || 'audio/wav'
      );

      return {
        audioBase64: normalized.audioBase64,
        mimeType: normalized.mimeType,
        voiceName: profile.voiceName,
        modelUsed: model,
      };
    } catch (err) {
      lastError = err;
      if (isRateLimitError(err) && !rateLimitError) {
        rateLimitError = err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[TTS model attempt failed: ${model}]`, msg);
    }
  }

  throw rateLimitError ?? lastError ?? new Error('Failed to synthesize voice audio.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ttsConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      const speaker = typeof req.body?.speaker === 'string' ? req.body.speaker : 'Narrator';
      const text = formatVoiceLineForTts(rawText);

      if (!text) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      if (text.length > 2000) {
        res.status(400).json({ error: 'Text exceeds maximum length of 2000 characters.' });
        return;
      }

      const cacheKey = buildTtsCacheKey(speaker, text);
      const cached = ttsCache.get(cacheKey) ?? (await readDiskCache(cacheKey));
      if (cached) {
        if (!ttsCache.has(cacheKey)) {
          ttsCache.set(cacheKey, cached);
        }
        res.json({ ...cached, cached: true });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Speech generation service is not configured.',
          fallbackRecommended: true,
        });
        return;
      }

      let pending = ttsInFlight.get(cacheKey);
      if (!pending) {
        pending = synthesizeWithBestModel(ai, text, speaker)
          .then((result) => {
            if (ttsCache.size >= MAX_CACHE_SIZE) {
              const oldestKey = ttsCache.keys().next().value;
              if (oldestKey) ttsCache.delete(oldestKey);
            }
            ttsCache.set(cacheKey, result);
            void writeDiskCache(cacheKey, result);
            return result;
          })
          .finally(() => {
            ttsInFlight.delete(cacheKey);
          });

        ttsInFlight.set(cacheKey, pending);
      }

      const result = await pending;
      res.json({ ...result, cached: false });
    } catch (error) {
      if (isRateLimitError(error)) {
        res.json({
          audioBase64: null,
          fallbackRecommended: true,
          rateLimited: true,
          retryAfterSeconds: extractRetryAfterSeconds(error),
        });
        return;
      }
      const message = error instanceof Error ? error.message : 'Failed to generate voice audio.';
      console.error('[TTS Error]', message);
      res.status(500).json({
        error: message,
        fallbackRecommended: true,
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
