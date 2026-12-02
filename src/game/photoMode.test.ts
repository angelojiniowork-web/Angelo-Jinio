import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizePhotoSlug,
  buildScreenshotFilename,
  shouldShowWorldGuide,
} from './photoMode.ts';

test('sanitizePhotoSlug normalizes location names into clean lowercase slugs', () => {
  assert.equal(sanitizePhotoSlug('SM Megamall'), 'sm-megamall');
  assert.equal(sanitizePhotoSlug("Gelo’s House in QC"), 'gelo-s-house-in-qc');
  assert.equal(sanitizePhotoSlug('   '), 'scene');
});

test('buildScreenshotFilename formats zone name and timestamp cleanly', () => {
  const date = new Date(2026, 10, 19, 8, 5, 3);
  const name = buildScreenshotFilename('Gongfu Hotpot', date);
  assert.equal(name, 'arkys-journey-gongfu-hotpot-20261119-080503.png');
});

test('shouldShowWorldGuide hides 3D path guide while Photo Mode is active', () => {
  assert.equal(
    shouldShowWorldGuide({
      allMilestonesCompleted: false,
      isVictory: false,
      showLetterModal: false,
      isPhotoMode: false,
    }),
    true
  );
  assert.equal(
    shouldShowWorldGuide({
      allMilestonesCompleted: false,
      isVictory: false,
      showLetterModal: false,
      isPhotoMode: true,
    }),
    false
  );
});
