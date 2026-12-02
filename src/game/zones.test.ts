import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_ZONES, getZoneAtPosition, calculateZoneWeights } from './zones.ts';

test('GAME_ZONES defines all 6 destinations plus neighborhood', () => {
  const keys = Object.keys(GAME_ZONES);
  assert.equal(keys.length, 7);
  assert.ok(GAME_ZONES.makaturing);
  assert.ok(GAME_ZONES.megamall);
  assert.ok(GAME_ZONES.gongfu);
  assert.ok(GAME_ZONES.tatalon);
  assert.ok(GAME_ZONES.worldvision);
  assert.ok(GAME_ZONES.home_qc);
  assert.ok(GAME_ZONES.neighborhood);
});

test('getZoneAtPosition correctly identifies Makaturing near spawn [0, 6]', () => {
  const zone = getZoneAtPosition({ x: 0, z: 6 });
  assert.equal(zone, 'makaturing');
});

test('getZoneAtPosition correctly identifies SM Megamall near [35, 20]', () => {
  const zone = getZoneAtPosition({ x: 35, z: 22 });
  assert.equal(zone, 'megamall');
});

test('getZoneAtPosition correctly identifies Gongfu Hotpot near [60, -15]', () => {
  const zone = getZoneAtPosition({ x: 58, z: -14 });
  assert.equal(zone, 'gongfu');
});

test('getZoneAtPosition falls back to neighborhood on open parkway', () => {
  const zone = getZoneAtPosition({ x: 0, z: 50 });
  assert.equal(zone, 'neighborhood');
});

test('calculateZoneWeights returns valid weights in [0, 1] range', () => {
  const weights = calculateZoneWeights({ x: 0, z: 6 });
  assert.ok(weights.makaturing > 0.8);
  assert.ok(weights.megamall === 0);

  // When walking between Makaturing and Megamall
  const blendWeights = calculateZoneWeights({ x: 18, z: 10 }, 10);
  assert.ok(blendWeights.neighborhood >= 0);
  assert.ok(blendWeights.makaturing <= 1);
});
