import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NPC_VOICE_PROFILES,
  getNpcVoiceProfile,
  formatVoiceLineForTts,
  buildTtsCacheKey,
  formatConversationForTts,
  computeLineTimeRanges,
  getLineIndexAtTime,
  snapRangesToAudioSilences,
} from './npcVoices.ts';
import { INITIAL_MILESTONES } from './milestones.ts';

test('Every milestone NPC has a configured voice profile with valid prebuilt voice and Tagalog style', () => {
  const validVoices = new Set(['Kore', 'Fenrir', 'Zephyr', 'Puck', 'Charon']);
  const femaleVoices = new Set(['Kore', 'Zephyr']);

  for (const milestone of INITIAL_MILESTONES) {
    const profile = NPC_VOICE_PROFILES[milestone.npcName];
    assert.ok(profile, `Missing voice profile for ${milestone.npcName}`);
    assert.ok(validVoices.has(profile.voiceName), `Invalid voice ${profile.voiceName}`);
    assert.ok(profile.style.length > 10, `Style prompt too short for ${milestone.npcName}`);
    assert.ok(
      profile.style.toLowerCase().includes('tagalog'),
      `Expected Tagalog voice direction for ${milestone.npcName}, got: ${profile.style}`
    );
    assert.ok(
      milestone.dialogue.lines.length >= 4,
      `Expected full multi-line Tagalog dialogue for ${milestone.npcName}`
    );
  }

  assert.ok(
    femaleVoices.has(NPC_VOICE_PROFILES['Fukerat'].voiceName),
    `Expected Fukerat to use a female voice ('Kore' or 'Zephyr'), got ${NPC_VOICE_PROFILES['Fukerat'].voiceName}`
  );
  assert.ok(
    NPC_VOICE_PROFILES['Fukerat'].style.toLowerCase().includes('female') ||
      NPC_VOICE_PROFILES['Fukerat'].style.toLowerCase().includes('filipina'),
    'Expected Fukerat style description to reflect female persona'
  );
});

test('getNpcVoiceProfile falls back cleanly for unknown speakers', () => {
  const profile = getNpcVoiceProfile('Unknown Stranger');
  assert.equal(profile.speaker, 'Unknown Stranger');
  assert.equal(profile.voiceName, 'Zephyr');
});

test('formatVoiceLineForTts normalizes whitespace cleanly', () => {
  assert.equal(
    formatVoiceLineForTts('  Arky!   Welcome   to Makaturing.\n '),
    'Arky! Welcome to Makaturing.'
  );
});

test('buildTtsCacheKey distinguishes different speakers and normalized text', () => {
  const keyA = buildTtsCacheKey('Ally', 'Hello Arky!');
  const keyB = buildTtsCacheKey('Gelo', 'Hello Arky!');
  const keyC = buildTtsCacheKey('Ally', '  Hello   Arky! ');
  assert.notEqual(keyA, keyB);
  assert.equal(keyA, keyC);
});

test('formatConversationForTts joins multiple dialogue lines into one natural script', () => {
  const script = formatConversationForTts(['  First line. ', '', 'Second   line! ']);
  assert.equal(script, 'First line. Second line!');
});

test('computeLineTimeRanges partitions total duration proportionally and covers full range', () => {
  const ranges = computeLineTimeRanges(['Short.', 'A significantly longer second sentence here.'], 10);
  assert.equal(ranges.length, 2);
  assert.equal(ranges[0].start, 0);
  assert.ok(ranges[0].end > 0 && ranges[0].end < 5);
  assert.equal(ranges[0].end, ranges[1].start);
  assert.equal(ranges[1].end, 10);
});

test('getLineIndexAtTime maps elapsed playback seconds to the matching line index', () => {
  const ranges = [
    { start: 0, end: 2.5 },
    { start: 2.5, end: 7.0 },
    { start: 7.0, end: 10.0 },
  ];
  assert.equal(getLineIndexAtTime(ranges, 0), 0);
  assert.equal(getLineIndexAtTime(ranges, 2.49), 0);
  assert.equal(getLineIndexAtTime(ranges, 2.5), 1);
  assert.equal(getLineIndexAtTime(ranges, 6.9), 1);
  assert.equal(getLineIndexAtTime(ranges, 7.1), 2);
  assert.equal(getLineIndexAtTime(ranges, 12.0), 2);
});

test('snapRangesToAudioSilences aligns estimated boundary to actual quiet pause', () => {
  const sampleRate = 1000;
  const totalSec = 4;
  const samples = new Float32Array(sampleRate * totalSec);
  // Loud speech everywhere EXCEPT a quiet pause centered around 2.4s (2.3s..2.5s)
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    samples[i] = t >= 2.3 && t <= 2.5 ? 0.001 : 0.6 * Math.sin(i * 0.2);
  }
  const estimated = [
    { start: 0, end: 1.9 },
    { start: 1.9, end: 4.0 },
  ];
  const snapped = snapRangesToAudioSilences(samples, sampleRate, estimated);
  assert.ok(
    snapped[0].end >= 2.28 && snapped[0].end <= 2.52,
    `Expected boundary near 2.4s silence gap, got ${snapped[0].end}`
  );
  assert.equal(snapped[0].end, snapped[1].start);
});
