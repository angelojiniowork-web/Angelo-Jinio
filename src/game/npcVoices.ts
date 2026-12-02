/**
 * NPC Voice Persona Configuration & Pure TTS Helpers
 * Maps each character in Arky's Journey to a distinct Gemini TTS voice and natural conversational style.
 */

export type PrebuiltVoiceName = 'Kore' | 'Fenrir' | 'Zephyr' | 'Puck' | 'Charon';

export interface NpcVoiceProfile {
  speaker: string;
  voiceName: PrebuiltVoiceName;
  style: string;
  pitchHint: number;
  rateHint: number;
}

export interface LineTimeRange {
  start: number;
  end: number;
}

const DEFAULT_VOICE_PROFILE: NpcVoiceProfile = {
  speaker: 'Narrator',
  voiceName: 'Zephyr',
  style:
    'Light, upbeat young Filipino storyteller speaking casual modern Gen Z Tagalog and Taglish—natural Metro Manila conversational vibe, friendly and never formal or deep',
  pitchHint: 1.02,
  rateHint: 1.0,
};

export const NPC_VOICE_PROFILES: Record<string, NpcVoiceProfile> = {
  Ally: {
    speaker: 'Ally',
    voiceName: 'Kore',
    style:
      'Bright, expressive young Filipina Gen Z bestie speaking light, casual Metro Manila Tagalog-Taglish—playful, warm, relaxed conversational flow, never formal or deep',
    pitchHint: 1.08,
    rateHint: 1.03,
  },
  'Kuya Guard': {
    speaker: 'Kuya Guard',
    voiceName: 'Fenrir',
    style:
      'Lively, upbeat, friendly Filipino mall security guard speaking casual modern Tagalog-Taglish with everyday chill energy, bright smile in his voice, not overly deep',
    pitchHint: 1.0,
    rateHint: 1.02,
  },
  'Front Desk Receptionist': {
    speaker: 'Front Desk Receptionist',
    voiceName: 'Zephyr',
    style:
      'Warm, cheerful young Filipina Gen Z restaurant host speaking light conversational Tagalog-Taglish—friendly, welcoming Metro Manila vibe, easygoing and natural',
    pitchHint: 1.06,
    rateHint: 1.0,
  },
  Fukerat: {
    speaker: 'Fukerat',
    voiceName: 'Kore',
    style:
      'Sweet, expressive, affectionate female Filipina Gen Z close friend speaking casual heartfelt Tagalog-Taglish—natural, light, warm bestie energy, never stiff or overly deep',
    pitchHint: 1.06,
    rateHint: 1.0,
  },
  'Ate Lei': {
    speaker: 'Ate Lei',
    voiceName: 'Zephyr',
    style:
      'Cool, supportive young-at-heart Filipina Ate and team lead speaking upbeat casual Tagalog-Taglish—encouraging, warm, modern Metro Manila conversational tone',
    pitchHint: 1.05,
    rateHint: 1.02,
  },
  Gelo: {
    speaker: 'Gelo',
    voiceName: 'Puck',
    style:
      'Sweet, gentle, youthful Filipino Gen Z boyfriend speaking soft, casual Tagalog-Taglish from the heart—light, warm, smiling conversational tone, not deep or formal',
    pitchHint: 1.03,
    rateHint: 0.99,
  },
};

export function getNpcVoiceProfile(speaker: string): NpcVoiceProfile {
  return (
    NPC_VOICE_PROFILES[speaker] ?? {
      ...DEFAULT_VOICE_PROFILE,
      speaker: speaker || DEFAULT_VOICE_PROFILE.speaker,
    }
  );
}

export function formatVoiceLineForTts(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function buildTtsCacheKey(speaker: string, text: string): string {
  const profile = getNpcVoiceProfile(speaker);
  return `${profile.speaker}::${profile.voiceName}::${profile.style}::${formatVoiceLineForTts(text)}`;
}

/**
 * Joins multi-line NPC dialogue into one cohesive conversational script
 * so voice synthesis renders natural pacing and inflection across sentences in a single request.
 */
export function formatConversationForTts(lines: string[]): string {
  return lines
    .map((line) => formatVoiceLineForTts(line))
    .filter(Boolean)
    .join(' ');
}

/**
 * Estimates spoken time ranges for each line within a combined audio clip
 * based on normalized character weights (accounting for punctuation pauses).
 */
export function computeLineTimeRanges(
  lines: string[],
  totalDurationSec: number
): LineTimeRange[] {
  if (lines.length === 0) return [];
  const safeDuration = Math.max(0.1, totalDurationSec);

  const weights = lines.map((line) => {
    const cleaned = formatVoiceLineForTts(line);
    if (!cleaned) return 1;
    const punctuationCount = (cleaned.match(/[.,!?;:—-]/g) || []).length;
    return Math.max(1, cleaned.length + punctuationCount * 4);
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let cursor = 0;

  return weights.map((weight, idx) => {
    const start = cursor;
    const isLast = idx === weights.length - 1;
    const end = isLast ? safeDuration : start + (weight / totalWeight) * safeDuration;
    cursor = end;
    return { start, end };
  });
}

/**
 * Finds the active line index for a given playback timestamp in seconds.
 */
export function getLineIndexAtTime(ranges: LineTimeRange[], elapsedSec: number): number {
  if (ranges.length === 0) return 0;
  for (let i = 0; i < ranges.length; i++) {
    if (elapsedSec < ranges[i].end || i === ranges.length - 1) {
      return i;
    }
  }
  return ranges.length - 1;
}

/**
 * Refines estimated sentence boundaries by snapping each internal boundary
 * to the quietest short silence window near the estimate in the decoded PCM samples.
 */
export function snapRangesToAudioSilences(
  samples: ArrayLike<number>,
  sampleRate: number,
  estimatedRanges: LineTimeRange[]
): LineTimeRange[] {
  if (estimatedRanges.length <= 1 || sampleRate <= 0 || samples.length === 0) {
    return estimatedRanges.map((r) => ({ ...r }));
  }

  const totalDuration = estimatedRanges[estimatedRanges.length - 1].end;
  const refined = estimatedRanges.map((r) => ({ ...r }));
  const windowSamples = Math.max(1, Math.floor(sampleRate * 0.06)); // 60ms RMS window
  const stepSamples = Math.max(1, Math.floor(sampleRate * 0.02)); // 20ms stride

  for (let i = 0; i < refined.length - 1; i++) {
    const targetSec = refined[i].end;
    const minBoundSec = Math.max(refined[i].start + 0.35, targetSec - 1.5);
    const maxBoundSec = Math.min(refined[i + 1].end - 0.35, targetSec + 1.5);
    if (minBoundSec >= maxBoundSec) continue;

    const startIdx = Math.max(0, Math.floor(minBoundSec * sampleRate));
    const endIdx = Math.min(samples.length - windowSamples, Math.floor(maxBoundSec * sampleRate));
    if (startIdx >= endIdx) continue;

    let bestRms = Number.POSITIVE_INFINITY;
    let bestMidIdx = Math.floor(targetSec * sampleRate);

    for (let idx = startIdx; idx <= endIdx; idx += stepSamples) {
      let sumSq = 0;
      for (let j = 0; j < windowSamples; j++) {
        const s = samples[idx + j];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / windowSamples);
      // Slight tie-breaker preference toward target estimate so long trailing silences don't skew
      const midIdx = idx + Math.floor(windowSamples / 2);
      const distPenalty = Math.abs(midIdx / sampleRate - targetSec) * 0.002;
      const score = rms + distPenalty;

      if (score < bestRms) {
        bestRms = score;
        bestMidIdx = midIdx;
      }
    }

    const snappedSec = Math.max(
      refined[i].start + 0.25,
      Math.min(totalDuration - 0.25, bestMidIdx / sampleRate)
    );
    refined[i].end = snappedSec;
    refined[i + 1].start = snappedSec;
  }

  return refined;
}
