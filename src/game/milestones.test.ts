import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_MILESTONES,
  getDistance2D,
  getBearingAngle,
  getActiveMilestone,
  completeMilestone,
  areAllPriorMilestonesCompleted,
  canGiftGeloFlowers,
  createReadyForGeloMilestones,
} from './milestones.ts';

test('Initial milestones state has 6 destinations with Makaturing unlocked', () => {
  assert.equal(INITIAL_MILESTONES.length, 6);
  assert.equal(INITIAL_MILESTONES[0].name, 'Makaturing');
  assert.equal(INITIAL_MILESTONES[0].unlocked, true);
  assert.equal(INITIAL_MILESTONES[0].completed, false);
  assert.equal(INITIAL_MILESTONES[1].unlocked, false);
});

test('getDistance2D correctly computes Euclidean distance on X-Z plane', () => {
  const p1: [number, number, number] = [0, 0, 0];
  const p2: [number, number, number] = [3, 10, 4];
  assert.equal(getDistance2D(p1, p2), 5);

  const objP1 = { x: 10, y: 0, z: 20 };
  const objP2 = { x: 10, y: 5, z: 25 };
  assert.equal(getDistance2D(objP1, objP2), 5);
});

test('getBearingAngle returns correct angle', () => {
  const source = { x: 0, z: 0 };
  const targetNorth = { x: 0, z: 10 };
  const angle = getBearingAngle(source, targetNorth);
  assert.equal(angle, 0);

  const targetEast = { x: 10, z: 0 };
  assert.ok(Math.abs(getBearingAngle(source, targetEast) - Math.PI / 2) < 0.001);
});

test('getActiveMilestone returns first uncompleted milestone', () => {
  const active = getActiveMilestone(INITIAL_MILESTONES);
  assert.equal(active.id, 1);
  assert.equal(active.name, 'Makaturing');
});

test('completeMilestone marks item as completed, yields inventory item and unlocks next milestone', () => {
  const { updatedMilestones, newInventoryItem, isGameComplete } = completeMilestone(
    INITIAL_MILESTONES,
    1
  );

  assert.equal(isGameComplete, false);
  assert.ok(newInventoryItem);
  assert.equal(newInventoryItem?.id, 'key_makaturing');
  assert.equal(updatedMilestones[0].completed, true);
  assert.equal(updatedMilestones[1].unlocked, true);

  // Active milestone should now be SM Megamall
  const nextActive = getActiveMilestone(updatedMilestones);
  assert.equal(nextActive.id, 2);
  assert.equal(nextActive.name, 'SM Megamall');
});

test('Completing all milestones marks game as complete', () => {
  let state = INITIAL_MILESTONES;
  for (let i = 1; i <= 6; i++) {
    const res = completeMilestone(state, i);
    state = res.updatedMilestones;
    if (i === 6) {
      assert.equal(res.isGameComplete, true);
    }
  }
});

test('Gelo gifts flowers only after all prior milestones (1-5) and finale with Gelo (6) are complete', () => {
  assert.equal(areAllPriorMilestonesCompleted(INITIAL_MILESTONES, 6), false);
  assert.equal(canGiftGeloFlowers(INITIAL_MILESTONES), false);

  // Completing 6 without 1-5 does NOT count as gifting finale flowers
  const premature = completeMilestone(INITIAL_MILESTONES, 6).updatedMilestones;
  assert.equal(areAllPriorMilestonesCompleted(premature, 6), false);
  assert.equal(canGiftGeloFlowers(premature), false);

  // Ready state (1-5 completed, 6 unlocked)
  const ready = createReadyForGeloMilestones();
  assert.equal(areAllPriorMilestonesCompleted(ready, 6), true);
  assert.equal(canGiftGeloFlowers(ready), false);
  assert.equal(getActiveMilestone(ready).id, 6);

  // Finishing with Gelo unlocks flowers and includes anniversary message
  const done = completeMilestone(ready, 6);
  assert.equal(done.isGameComplete, true);
  assert.equal(canGiftGeloFlowers(done.updatedMilestones), true);
  assert.ok(
    done.updatedMilestones[5].dialogue.lines.some((line) =>
      /Happy Anniversary,\s*my love/i.test(line)
    )
  );
});
