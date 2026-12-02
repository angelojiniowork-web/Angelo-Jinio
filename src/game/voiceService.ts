import { audioManager } from './audio.ts';
import {
  buildTtsCacheKey,
  computeLineTimeRanges,
  formatConversationForTts,
  getLineIndexAtTime,
  LineTimeRange,
  snapRangesToAudioSilences,
} from './npcVoices.ts';

export type VoicePhase = 'loading' | 'speaking' | 'finished' | 'muted' | 'fallback';

interface TtsResponse {
  audioBase64?: string | null;
  mimeType?: string;
  modelUsed?: string;
  error?: string;
  fallbackRecommended?: boolean;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
}

interface DecodedConversation {
  buffer: AudioBuffer;
  ranges: LineTimeRange[];
}

interface TtsFetchResult {
  audioBase64: string | null;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
}

class VoiceService {
  private audioCache = new Map<string, string>();
  private decodedCache = new Map<string, DecodedConversation>();
  private inFlight = new Map<string, Promise<TtsFetchResult>>();
  private activeAbortController: AbortController | null = null;
  private playbackGeneration: number = 0;
  private rateLimitedUntil: number = 0;

  /**
   * Fetches (or returns cached) base64 WAV audio from the server /api/tts endpoint.
   */
  public async fetchLineAudio(
    speaker: string,
    text: string,
    forceRetry: boolean = false
  ): Promise<TtsFetchResult> {
    const key = buildTtsCacheKey(speaker, text);
    const cached = this.audioCache.get(key);
    if (cached) return { audioBase64: cached };

    if (forceRetry) {
      this.rateLimitedUntil = 0;
    } else if (Date.now() < this.rateLimitedUntil) {
      const remaining = Math.max(1, Math.ceil((this.rateLimitedUntil - Date.now()) / 1000));
      return { audioBase64: null, rateLimited: true, retryAfterSeconds: remaining };
    }

    const existingPromise = this.inFlight.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = (async (): Promise<TtsFetchResult> => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ speaker, text }),
        });

        if (!res.ok) {
          return { audioBase64: null };
        }

        const data = (await res.json()) as TtsResponse;
        if (data.rateLimited) {
          const waitSec = typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : 12;
          this.rateLimitedUntil = Date.now() + waitSec * 1000;
          return {
            audioBase64: null,
            rateLimited: true,
            retryAfterSeconds: waitSec,
          };
        }
        if (data.audioBase64) {
          this.rateLimitedUntil = 0;
          this.audioCache.set(key, data.audioBase64);
          return { audioBase64: data.audioBase64 };
        }
        return { audioBase64: null };
      } catch {
        return { audioBase64: null };
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  private async getDecodedConversation(
    speaker: string,
    lines: string[],
    forceRetry: boolean = false
  ): Promise<{
    decoded: DecodedConversation | null;
    rateLimited?: boolean;
    retryAfterSeconds?: number;
  }> {
    const script = formatConversationForTts(lines);
    if (!script) return { decoded: null };

    const key = buildTtsCacheKey(speaker, script);
    const cached = this.decodedCache.get(key);
    if (cached) return { decoded: cached };

    const fetched = await this.fetchLineAudio(speaker, script, forceRetry);
    if (!fetched.audioBase64) {
      return {
        decoded: null,
        rateLimited: fetched.rateLimited,
        retryAfterSeconds: fetched.retryAfterSeconds,
      };
    }

    try {
      const buffer = await audioManager.decodeVoiceWavBase64(fetched.audioBase64);
      const estimated = computeLineTimeRanges(lines, buffer.duration);
      const samples = buffer.numberOfChannels > 0 ? buffer.getChannelData(0) : new Float32Array(0);
      const ranges = snapRangesToAudioSilences(samples, buffer.sampleRate, estimated);
      const entry = { buffer, ranges };
      this.decodedCache.set(key, entry);
      return { decoded: entry };
    } catch {
      return { decoded: null };
    }
  }

  public stop() {
    this.playbackGeneration += 1;
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
    audioManager.stopVoiceAudio();
  }

  /**
   * Speaks an entire NPC conversation as one seamless Gemini TTS audio performance,
   * snapping Next/Replay seeks to real silence pauses and strictly preventing overlapping voices.
   */
  public async playConversation(
    speaker: string,
    lines: string[],
    startLineIndex: number,
    callbacks: {
      onPhaseChange: (phase: VoicePhase, retryAfterSeconds?: number) => void;
      onLevel: (level: number) => void;
      onLineChange: (lineIndex: number) => void;
    },
    options?: { forceRetry?: boolean }
  ): Promise<boolean> {
    this.stop();
    const myGen = this.playbackGeneration;
    const forceRetry = Boolean(options?.forceRetry);

    if (audioManager.getMuted()) {
      callbacks.onPhaseChange('muted');
      callbacks.onLevel(0);
      return false;
    }

    const controller = new AbortController();
    this.activeAbortController = controller;
    const { signal } = controller;

    const script = formatConversationForTts(lines);
    const key = buildTtsCacheKey(speaker, script);

    if (!this.decodedCache.has(key) && !this.audioCache.has(key)) {
      callbacks.onPhaseChange('loading');
    }

    const { decoded, rateLimited, retryAfterSeconds } = await this.getDecodedConversation(
      speaker,
      lines,
      forceRetry
    );
    if (signal.aborted || myGen !== this.playbackGeneration) return false;

    if (!decoded) {
      callbacks.onPhaseChange('fallback', rateLimited ? retryAfterSeconds : undefined);
      callbacks.onLevel(0);
      return false;
    }

    const clampedIndex = Math.max(0, Math.min(lines.length - 1, startLineIndex));
    const startOffsetSec = decoded.ranges[clampedIndex]?.start ?? 0;
    let lastReportedIndex = clampedIndex;

    try {
      callbacks.onPhaseChange('speaking');
      const completedNaturally = await audioManager.playVoiceBuffer(decoded.buffer, {
        startOffsetSec,
        onLevel: (lvl) => {
          if (!signal.aborted && myGen === this.playbackGeneration) {
            callbacks.onLevel(lvl);
          }
        },
        onProgress: (elapsedSec) => {
          if (signal.aborted || myGen !== this.playbackGeneration) return;
          const activeIdx = getLineIndexAtTime(decoded.ranges, elapsedSec);
          if (activeIdx !== lastReportedIndex && activeIdx >= clampedIndex) {
            lastReportedIndex = activeIdx;
            callbacks.onLineChange(activeIdx);
          }
        },
      });

      if (signal.aborted || myGen !== this.playbackGeneration) return false;

      if (completedNaturally) {
        callbacks.onPhaseChange('finished');
      }
      return completedNaturally;
    } catch {
      if (!signal.aborted && myGen === this.playbackGeneration) {
        callbacks.onPhaseChange('fallback');
        callbacks.onLevel(0);
      }
      return false;
    }
  }
}

export const voiceService = new VoiceService();
