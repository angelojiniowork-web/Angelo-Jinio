import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNpcInteractionStyle,
  computeFacingYaw,
  lerpAngle,
  computeConversationPose,
  computeDialogueCameraGoal,
} from './npcInteraction.ts';
import { INITIAL_MILESTONES } from './milestones.ts';

test('Every milestone NPC maps to a dedicated conversation interaction style', () => {
  const styles = new Set(INITIAL_MILESTONES.map((m) => getNpcInteractionStyle(m.npcName)));
  assert.equal(styles.size, 6, 'Expected all 6 NPCs to have unique signature gestures');
});

test('computeFacingYaw and lerpAngle rotate cleanly via shortest angular path', () => {
  const yawToSouth = computeFacingYaw(0, 6, 0, 10);
  assert.ok(Math.abs(yawToSouth) < 0.001, 'Facing +Z should be 0 rad');

  const yawToNorth = computeFacingYaw(0, 10, 0, 6);
  assert.ok(Math.abs(Math.abs(yawToNorth) - Math.PI) < 0.001, 'Facing -Z should be ±PI rad');

  // Shortest-path wrap across -PI / +PI boundary
  const wrapped = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(Math.abs(wrapped) - Math.PI) < 0.01);
});

test('computeConversationPose scales mouth and arm gestures cleanly with audio level', () => {
  for (const milestone of INITIAL_MILESTONES) {
    const style = getNpcInteractionStyle(milestone.npcName);
    const quiet = computeConversationPose(style, 1.25, 17, 0);
    const loud = computeConversationPose(style, 1.25, 17, 1);

    assert.ok(loud.mouthScaleY > quiet.mouthScaleY, `${milestone.npcName} mouth should open more when speaking loudly`);
    assert.ok(loud.rightArmX < -0.5, `${milestone.npcName} should raise/gesture arm while speaking`);
  }
});

test('computeDialogueCameraGoal frames midpoint from side without placing camera directly behind Arky', () => {
  const goal = computeDialogueCameraGoal({ x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: 6 });
  assert.ok(Math.abs(goal.position.x) > 2.0, 'Camera should step to the side for a clear two-shot');
  assert.equal(goal.lookAt.x, 0);
  assert.equal(goal.lookAt.z, 8);
  assert.ok(goal.position.y > goal.lookAt.y);
});
