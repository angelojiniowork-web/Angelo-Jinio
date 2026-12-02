/**
 * NPC Look-At and Head-Tracking Computation
 * Pure mathematical functions for calculating realistic, anatomically clamped
 * head orientation angles and idle micro-motions toward the player.
 */

export interface NpcLookAtResult {
  shouldLook: boolean;
  targetYaw: number;
  targetPitch: number;
  distance: number;
  localYaw: number;
}

export interface NpcPose {
  x: number;
  y: number;
  z: number;
  rotationY: number;
}

export interface TargetPosition {
  x: number;
  y: number;
  z: number;
}

/**
 * Calculates head tracking yaw & pitch for an NPC facing rotationY in radians.
 * Clamps head yaw to natural anatomical neck range (approx ±60°) and pitch to ±20°.
 */
export function calculateNpcLookAt(
  npc: NpcPose,
  target: TargetPosition,
  maxDistance: number = 14,
  maxFovRad: number = 1.6, // ~91 degrees field of attention
  maxYawRad: number = 1.05, // ~60 degrees maximum neck turn
  maxPitchRad: number = 0.35 // ~20 degrees maximum neck pitch
): NpcLookAtResult {
  const dx = target.x - npc.x;
  const dz = target.z - npc.z;
  const dy = (target.y + 1.2) - (npc.y + 1.48); // Target chest vs NPC neck

  const distXZ = Math.hypot(dx, dz);
  const distance = Math.hypot(distXZ, dy);

  if (distance === 0) {
    return {
      shouldLook: false,
      targetYaw: 0,
      targetPitch: 0,
      distance: 0,
      localYaw: 0,
    };
  }

  // World bearing angle to target
  const worldAngle = Math.atan2(dx, dz);

  // Relative angle to NPC forward facing vector
  let localYaw = worldAngle - npc.rotationY;
  while (localYaw < -Math.PI) localYaw += Math.PI * 2;
  while (localYaw > Math.PI) localYaw -= Math.PI * 2;

  // Check if target is within visual range and in front of NPC
  const inRange = distance <= maxDistance;
  const inFov = Math.abs(localYaw) <= maxFovRad;

  if (inRange && inFov) {
    // Clamped head orientation
    const targetYaw = Math.max(-maxYawRad, Math.min(maxYawRad, localYaw));
    const rawPitch = Math.atan2(dy, Math.max(0.6, distXZ));
    const targetPitch = Math.max(-maxPitchRad, Math.min(maxPitchRad, rawPitch));

    return {
      shouldLook: true,
      targetYaw,
      targetPitch,
      distance,
      localYaw,
    };
  }

  return {
    shouldLook: false,
    targetYaw: 0,
    targetPitch: 0,
    distance,
    localYaw,
  };
}

/**
 * Computes natural idle head micro-motions when not actively tracking
 */
export function calculateIdleHeadPose(time: number, seed: number = 0): { idleYaw: number; idlePitch: number } {
  // Slower, organic breathing and wandering gaze
  const idleYaw = Math.sin(time * 0.7 + seed) * 0.09 + Math.cos(time * 0.33 + seed * 2) * 0.04;
  const idlePitch = Math.sin(time * 1.4 + seed) * 0.035;

  return { idleYaw, idlePitch };
}
