import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateNpcLookAt, calculateIdleHeadPose } from './npcTracking.ts';

test('calculateNpcLookAt tracks target directly in front of NPC', () => {
  // NPC at (0, 0, 6) facing Math.PI (facing -Z towards 0, 0, 0)
  const npc = { x: 0, y: 0, z: 6, rotationY: Math.PI };
  // Target at (0, 0, 2) (directly in front, 4m away)
  const target = { x: 0, y: 0, z: 2 };

  const res = calculateNpcLookAt(npc, target, 14);
  assert.equal(res.shouldLook, true);
  assert.ok(Math.abs(res.targetYaw) < 0.05, `Expected targetYaw close to 0, got ${res.targetYaw}`);
  assert.ok(res.distance < 5);
});

test('calculateNpcLookAt turns head to the right when target is to NPC right', () => {
  // NPC at (0, 0, 6) facing Math.PI (facing -Z)
  // Right in NPC view is -X (since facing -Z, +X is NPC left, -X is NPC right)
  const npc = { x: 0, y: 0, z: 6, rotationY: Math.PI };
  const target = { x: -3, y: 0, z: 2 };

  const res = calculateNpcLookAt(npc, target, 14);
  assert.equal(res.shouldLook, true);
  // Target is to the right in local space
  assert.ok(res.targetYaw > 0.1, `Expected positive targetYaw, got ${res.targetYaw}`);
  assert.ok(res.targetYaw <= 1.05, `Expected clamped yaw <= 1.05, got ${res.targetYaw}`);
});

test('calculateNpcLookAt clamps extreme angles to maximum neck limit', () => {
  const npc = { x: 0, y: 0, z: 6, rotationY: Math.PI };
  // Target at extreme 80 degree angle
  const target = { x: 8, y: 0, z: 4.5 };

  const res = calculateNpcLookAt(npc, target, 14);
  assert.equal(res.shouldLook, true);
  // Clamped to max 1.05 radians (~60 deg)
  assert.ok(Math.abs(res.targetYaw) <= 1.0501);
});

test('calculateNpcLookAt ignores targets outside maximum distance', () => {
  const npc = { x: 0, y: 0, z: 6, rotationY: Math.PI };
  // Target 25 meters away
  const target = { x: 0, y: 0, z: -20 };

  const res = calculateNpcLookAt(npc, target, 14);
  assert.equal(res.shouldLook, false);
  assert.equal(res.targetYaw, 0);
  assert.ok(res.distance > 14);
});

test('calculateNpcLookAt does not turn head if target is behind the NPC', () => {
  const npc = { x: 0, y: 0, z: 6, rotationY: Math.PI };
  // Target at (0, 0, 10), which is behind NPC
  const target = { x: 0, y: 0, z: 10 };

  const res = calculateNpcLookAt(npc, target, 14);
  assert.equal(res.shouldLook, false);
  assert.equal(res.targetYaw, 0);
});

test('calculateIdleHeadPose produces bounded natural micro-movements', () => {
  for (let t = 0; t < 10; t += 0.5) {
    const idle1 = calculateIdleHeadPose(t, 1.23);
    const idle2 = calculateIdleHeadPose(t, 4.56);

    assert.ok(Math.abs(idle1.idleYaw) <= 0.15, 'idleYaw within subtle range');
    assert.ok(Math.abs(idle1.idlePitch) <= 0.05, 'idlePitch within subtle range');
    // Different seeds should not produce identical values
    assert.notEqual(idle1.idleYaw, idle2.idleYaw);
  }
});
