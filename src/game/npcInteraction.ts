/**
 * Pure interaction kinematics, facing math, and two-shot dialogue framing
 * so every NPC performs a unique, speech-synced physical interaction while talking to Arky.
 */

export type NpcGestureStyle =
  | 'wave_point'
  | 'guard_salute'
  | 'host_welcome'
  | 'warm_blessing'
  | 'cheer_thumbsup'
  | 'loving_embrace';

export interface ConversationPose {
  leftArmX: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmZ: number;
  torsoLeanX: number;
  torsoTiltZ: number;
  headNodX: number;
  headTiltZ: number;
  mouthScaleY: number;
}

export interface DialogueCameraGoal {
  position: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
}

export function getNpcInteractionStyle(npcName: string): NpcGestureStyle {
  switch (npcName) {
    case 'Ally':
      return 'wave_point';
    case 'Kuya Guard':
      return 'guard_salute';
    case 'Front Desk Receptionist':
      return 'host_welcome';
    case 'Fukerat':
      return 'warm_blessing';
    case 'Ate Lei':
      return 'cheer_thumbsup';
    case 'Gelo':
      return 'loving_embrace';
    default:
      return 'wave_point';
  }
}

export function computeFacingYaw(fromX: number, fromZ: number, toX: number, toZ: number): number {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return 0;
  return Math.atan2(dx, dz);
}

export function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * Math.max(0, Math.min(1, alpha));
}

export function computeConversationPose(
  style: NpcGestureStyle,
  time: number,
  seed: number,
  audioLevel: number
): ConversationPose {
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const voiceEnergy = 0.25 + clampedLevel * 0.75;
  const waveFast = Math.sin(time * 6.2 + seed);
  const waveMed = Math.sin(time * 3.8 + seed * 1.3);
  const waveCos = Math.cos(time * 4.4 + seed * 0.7);
  const mouthPulse = Math.max(0, Math.sin(time * 16 + seed) * 0.5 + 0.5);
  const mouthScaleY = 0.45 + clampedLevel * (0.9 + mouthPulse * 0.9);

  switch (style) {
    case 'wave_point':
      return {
        leftArmX: -0.68 + waveCos * 0.25 * voiceEnergy,
        leftArmZ: 0.32 + Math.abs(waveMed) * 0.16,
        rightArmX: -1.85 + waveFast * 0.32 * voiceEnergy,
        rightArmZ: -0.48 - Math.sin(time * 5.5 + seed) * 0.28 * voiceEnergy,
        torsoLeanX: 0.06 + waveMed * 0.035,
        torsoTiltZ: waveMed * 0.045,
        headNodX: waveFast * 0.09 * voiceEnergy,
        headTiltZ: 0.08 + waveMed * 0.05,
        mouthScaleY,
      };

    case 'guard_salute':
      return {
        leftArmX: -0.52 + waveMed * 0.25 * voiceEnergy,
        leftArmZ: 0.28 + waveCos * 0.12,
        rightArmX: -2.05 + waveFast * 0.22 * voiceEnergy,
        rightArmZ: -0.28 + Math.sin(time * 5.4 + seed) * 0.14,
        torsoLeanX: 0.05,
        torsoTiltZ: waveMed * 0.03,
        headNodX: waveFast * 0.09 * voiceEnergy,
        headTiltZ: -0.04 + waveMed * 0.035,
        mouthScaleY,
      };

    case 'host_welcome':
      return {
        // Left arm holds tablet steady while right arm welcomes warmly
        leftArmX: -0.72 + waveMed * 0.06,
        leftArmZ: 0.24,
        rightArmX: -1.32 + waveCos * 0.32 * voiceEnergy,
        rightArmZ: -0.72 - Math.abs(waveMed) * 0.25 * voiceEnergy,
        torsoLeanX: 0.1 + Math.abs(waveMed) * 0.04,
        torsoTiltZ: -0.03 + waveCos * 0.03,
        headNodX: 0.06 + waveFast * 0.08 * voiceEnergy,
        headTiltZ: 0.06 + waveMed * 0.04,
        mouthScaleY,
      };

    case 'warm_blessing':
      return {
        // Expressive open-arms blessing gesture
        leftArmX: -1.35 + waveMed * 0.26 * voiceEnergy,
        leftArmZ: 0.56 + Math.abs(waveCos) * 0.24 * voiceEnergy,
        rightArmX: -1.35 + waveCos * 0.26 * voiceEnergy,
        rightArmZ: -0.56 - Math.abs(waveMed) * 0.24 * voiceEnergy,
        torsoLeanX: 0.07 + waveMed * 0.03,
        torsoTiltZ: waveMed * 0.06,
        headNodX: waveFast * 0.08 * voiceEnergy,
        headTiltZ: 0.08 + waveCos * 0.05,
        mouthScaleY,
      };

    case 'cheer_thumbsup':
      return {
        // Encouraging fist-pump / thumbs-up energy
        leftArmX: -0.62 + waveMed * 0.22 * voiceEnergy,
        leftArmZ: 0.28 + waveCos * 0.12,
        rightArmX: -2.02 + waveFast * 0.28 * voiceEnergy,
        rightArmZ: -0.3 - Math.abs(waveMed) * 0.18,
        torsoLeanX: 0.06,
        torsoTiltZ: waveMed * 0.045,
        headNodX: waveFast * 0.1 * voiceEnergy,
        headTiltZ: -0.05 + waveMed * 0.045,
        mouthScaleY,
      };

    case 'loving_embrace':
      return {
        // Both arms open warmly reaching toward Arky
        leftArmX: -1.38 + waveMed * 0.22 * voiceEnergy,
        leftArmZ: 0.48 + Math.abs(waveCos) * 0.16 * voiceEnergy,
        rightArmX: -1.38 + waveCos * 0.22 * voiceEnergy,
        rightArmZ: -0.48 - Math.abs(waveMed) * 0.16 * voiceEnergy,
        torsoLeanX: 0.11 + waveMed * 0.03,
        torsoTiltZ: waveMed * 0.045,
        headNodX: 0.05 + waveFast * 0.07 * voiceEnergy,
        headTiltZ: 0.07 + waveMed * 0.04,
        mouthScaleY,
      };
  }
}

/**
 * Computes a clean side-angle two-shot camera goal so Arky and the speaking NPC
 * are both clearly visible face-to-face above the bottom dialogue card.
 */
export function computeDialogueCameraGoal(
  playerPos: { x: number; y: number; z: number },
  npcPos: { x: number; y: number; z: number }
): DialogueCameraGoal {
  const dx = npcPos.x - playerPos.x;
  const dz = npcPos.z - playerPos.z;
  const len = Math.hypot(dx, dz) || 1;
  const dirX = dx / len;
  const dirZ = dz / len;

  // Perpendicular lateral vector (right of player-to-NPC line)
  const sideX = -dirZ;
  const sideZ = dirX;

  const midX = (playerPos.x + npcPos.x) * 0.5;
  const midZ = (playerPos.z + npcPos.z) * 0.5;

  return {
    position: {
      x: midX + sideX * 4.5 - dirX * 0.35,
      y: Math.max(playerPos.y, npcPos.y) + 2.05,
      z: midZ + sideZ * 4.5 - dirZ * 0.35,
    },
    lookAt: {
      x: midX,
      y: Math.max(playerPos.y, npcPos.y) + 0.85,
      z: midZ,
    },
  };
}
