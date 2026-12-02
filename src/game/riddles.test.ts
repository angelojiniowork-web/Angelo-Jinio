import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_MILESTONES } from './milestones.ts';
import {
  MILESTONE_RIDDLES,
  getRiddleForMilestone,
  shouldAskRiddleBeforeItem,
  evaluateRiddleAnswer,
} from './riddles.ts';

test('Every item-bearing milestone (1-5) has a well-formed 4-option riddle', () => {
  const itemMilestones = INITIAL_MILESTONES.filter((m) => Boolean(m.inventoryItem));
  assert.equal(itemMilestones.length, 5);

  for (const milestone of itemMilestones) {
    const riddle = getRiddleForMilestone(milestone.id);
    assert.ok(riddle, `Missing riddle for milestone ${milestone.id}`);
    assert.equal(riddle.milestoneId, milestone.id);
    assert.equal(riddle.options.length, 4);
    assert.ok(riddle.correctIndex >= 0 && riddle.correctIndex < riddle.options.length);
    assert.ok(riddle.question.trim().length > 10);
    assert.ok(riddle.hint.trim().length > 5);
    assert.ok(riddle.successMessage.trim().length > 5);
    assert.ok(
      !riddle.question.toLowerCase().includes(milestone.name.toLowerCase()),
      `Riddle ${milestone.id} question should not leak milestone name "${milestone.name}"`
    );
    const correctOption = riddle.options[riddle.correctIndex].toLowerCase();
    assert.ok(
      !riddle.question.toLowerCase().includes(correctOption),
      `Riddle ${milestone.id} question should not contain exact correct option`
    );
  }
});

test('shouldAskRiddleBeforeItem returns true only for uncompleted milestones with items', () => {
  const makaturing = INITIAL_MILESTONES[0];
  assert.equal(shouldAskRiddleBeforeItem(makaturing), true);

  const completedMakaturing = { ...makaturing, completed: true };
  assert.equal(shouldAskRiddleBeforeItem(completedMakaturing), false);

  const finaleQc = INITIAL_MILESTONES[5];
  assert.equal(finaleQc.inventoryItem, undefined);
  assert.equal(shouldAskRiddleBeforeItem(finaleQc), false);
});

test('evaluateRiddleAnswer distinguishes right, wrong, and invalid option indices', () => {
  const riddle = MILESTONE_RIDDLES[1];

  const rightRes = evaluateRiddleAnswer(riddle, riddle.correctIndex);
  assert.equal(rightRes.isCorrect, true);
  assert.equal(rightRes.feedback, riddle.successMessage);

  const wrongIdx = (riddle.correctIndex + 1) % riddle.options.length;
  const wrongRes = evaluateRiddleAnswer(riddle, wrongIdx);
  assert.equal(wrongRes.isCorrect, false);
  assert.ok(wrongRes.feedback.includes(riddle.hint));

  const oobRes = evaluateRiddleAnswer(riddle, 99);
  assert.equal(oobRes.isCorrect, false);
  assert.ok(oobRes.feedback.includes(riddle.hint));
});
