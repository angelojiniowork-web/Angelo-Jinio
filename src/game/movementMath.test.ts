import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAnalogStickVector, computeWorldMovement } from './movementMath.ts';
import { PlayerInput } from './types.ts';

const EMPTY_INPUT: PlayerInput = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
  interact: false,
};

test('computeAnalogStickVector applies deadzone and clamps knob to circle radius', () => {
  const insideDeadzone = computeAnalogStickVector(2, 2, 44, 0.12);
  assert.equal(insideDeadzone.x, 0);
  assert.equal(insideDeadzone.y, 0);

  const clamped = computeAnalogStickVector(100, 0, 44, 0.12);
  assert.ok(Math.abs(clamped.knobX - 44) < 1e-6);
  assert.ok(Math.abs(clamped.knobY) < 1e-6);
  assert.ok(Math.abs(clamped.x - 1) < 1e-6);
});

test('computeWorldMovement maps forward/right accurately at cameraYaw = 0', () => {
  const fwd = computeWorldMovement({ ...EMPTY_INPUT, forward: true }, 0, 5);
  assert.equal(fwd.isMoving, true);
  assert.ok(Math.abs(fwd.worldVelX) < 1e-6);
  assert.ok(Math.abs(fwd.worldVelZ + 5) < 1e-6);

  const right = computeWorldMovement({ ...EMPTY_INPUT, right: true }, 0, 5);
  assert.ok(Math.abs(right.worldVelX - 5) < 1e-6);
  assert.ok(Math.abs(right.worldVelZ) < 1e-6);
});

test('computeWorldMovement rotates forward/right accurately when camera orbits +90 degrees', () => {
  const yaw = Math.PI / 2; // camera sitting on +X looking toward -X
  const fwd = computeWorldMovement({ ...EMPTY_INPUT, forward: true }, yaw, 5);
  assert.ok(Math.abs(fwd.worldVelX + 5) < 1e-6, `Expected -5, got ${fwd.worldVelX}`);
  assert.ok(Math.abs(fwd.worldVelZ) < 1e-6);

  const right = computeWorldMovement({ ...EMPTY_INPUT, right: true }, yaw, 5);
  assert.ok(Math.abs(right.worldVelX) < 1e-6);
  assert.ok(Math.abs(right.worldVelZ + 5) < 1e-6, `Expected -5, got ${right.worldVelZ}`);
});

test('computeWorldMovement supports 360-degree analog joystick partial tilt speed', () => {
  const halfDiag = computeWorldMovement(
    { ...EMPTY_INPUT, analogX: 0.3, analogY: -0.4 },
    0,
    5
  );
  assert.equal(halfDiag.isMoving, true);
  assert.ok(Math.abs(halfDiag.intensity - 0.5) < 1e-6);
  assert.ok(Math.abs(halfDiag.worldVelX - 1.5) < 1e-6);
  assert.ok(Math.abs(halfDiag.worldVelZ + 2.0) < 1e-6);
});
