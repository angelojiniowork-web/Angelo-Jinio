import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGuideEndpoints,
  sampleGuidePathPoints,
  computeChevronPlacements,
} from './pathGuide.ts';

test('computeGuideEndpoints trims start and end margins cleanly when target is far', () => {
  const res = computeGuideEndpoints({ x: 0, z: 10 }, { x: 0, z: 0 }, 1.0, 1.5);
  assert.equal(res.visible, true);
  assert.ok(Math.abs(res.totalDistance - 10) < 1e-6);
  assert.ok(Math.abs(res.trimmedLength - 7.5) < 1e-6);
  assert.ok(Math.abs(res.start.z - 9.0) < 1e-6);
  assert.ok(Math.abs(res.end.z - 1.5) < 1e-6);
  assert.ok(Math.abs(Math.abs(res.yaw) - Math.PI) < 1e-6);
});

test('computeGuideEndpoints hides guide when player is already right beside target', () => {
  const res = computeGuideEndpoints({ x: 0, z: 6.8 }, { x: 0, z: 6.0 }, 0.85, 1.1);
  assert.equal(res.visible, false);
  assert.equal(res.trimmedLength, 0);
});

test('sampleGuidePathPoints produces evenly spaced monotonically increasing samples', () => {
  const pts = sampleGuidePathPoints({ x: 0, z: 0 }, { x: 10, z: 0 }, 10);
  assert.equal(pts.length, 11);
  assert.equal(pts[0].x, 0);
  assert.equal(pts[10].x, 10);
  assert.equal(pts[5].distanceFromStart, 5);
});

test('computeChevronPlacements aligns yaw toward target and bounds chevron count', () => {
  const chevrons = computeChevronPlacements({ x: 0, z: 0 }, { x: 40, z: 0 }, 4.0, 16);
  assert.ok(chevrons.length >= 1 && chevrons.length <= 16);
  for (const c of chevrons) {
    assert.ok(Math.abs(c.yaw - Math.PI / 2) < 1e-6);
    assert.ok(c.x > 0 && c.x < 40);
    assert.ok(c.normalizedProgress > 0 && c.normalizedProgress < 1);
  }
});
