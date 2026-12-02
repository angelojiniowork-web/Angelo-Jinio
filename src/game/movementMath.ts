import { PlayerInput } from './types.ts';

/**
 * Computes a normalized 2D analog stick vector clamped to the unit circle,
 * applying a radial deadzone and smooth magnitude rescaling.
 */
export function computeAnalogStickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone: number = 0.12
): { x: number; y: number; knobX: number; knobY: number } {
  if (maxRadius <= 0) {
    return { x: 0, y: 0, knobX: 0, knobY: 0 };
  }

  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist === 0) {
    return { x: 0, y: 0, knobX: 0, knobY: 0 };
  }

  const clampedDist = Math.min(dist, maxRadius);
  const ux = dx / dist;
  const uy = dy / dist;

  const knobX = ux * clampedDist;
  const knobY = uy * clampedDist;

  const normalizedMag = clampedDist / maxRadius;
  if (normalizedMag <= deadzone) {
    return { x: 0, y: 0, knobX, knobY };
  }

  const rescaledMag = Math.min(1, (normalizedMag - deadzone) / (1 - deadzone));
  return {
    x: ux * rescaledMag,
    y: uy * rescaledMag,
    knobX,
    knobY,
  };
}

/**
 * Converts keyboard + circular analog joystick input into camera-relative world XZ velocity.
 */
export function computeWorldMovement(
  input: PlayerInput,
  cameraYaw: number,
  maxSpeed: number
): { worldVelX: number; worldVelZ: number; isMoving: boolean; intensity: number } {
  let moveX = input.analogX ?? 0;
  let moveZ = input.analogY ?? 0;

  // Keyboard overrides / combines cleanly with analog vector
  let kbX = 0;
  let kbZ = 0;
  if (input.forward) kbZ -= 1;
  if (input.backward) kbZ += 1;
  if (input.left) kbX -= 1;
  if (input.right) kbX += 1;

  if (kbX !== 0 || kbZ !== 0) {
    moveX = kbX;
    moveZ = kbZ;
  }

  const mag = Math.sqrt(moveX * moveX + moveZ * moveZ);
  if (mag < 0.001) {
    return { worldVelX: 0, worldVelZ: 0, isMoving: false, intensity: 0 };
  }

  // Clamp magnitude to 1 while preserving partial analog tilt intensity
  const intensity = Math.min(1, mag);
  const dirX = moveX / mag;
  const dirZ = moveZ / mag;

  // Camera forward on XZ is (-sin(yaw), -cos(yaw)); camera right is (cos(yaw), -sin(yaw))
  const cosY = Math.cos(cameraYaw);
  const sinY = Math.sin(cameraYaw);
  const worldDirX = dirX * cosY + dirZ * sinY;
  const worldDirZ = -dirX * sinY + dirZ * cosY;

  const speed = maxSpeed * intensity;
  return {
    worldVelX: worldDirX * speed,
    worldVelZ: worldDirZ * speed,
    isMoving: true,
    intensity,
  };
}
