import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMarkerProjection,
  calculatePlayerHeadingDeg,
  ZOOM_LEVELS,
} from './miniMapMath.ts';

test('calculateMarkerProjection correctly maps destination in front of player', () => {
  // Player at (0, 10), Target at (0, 0) (10m North)
  const player = { x: 0, z: 10 };
  const target = { x: 0, z: 0 };
  const maxRadiusMeters = 50;
  const pixelRadius = 80;

  const proj = calculateMarkerProjection(target, player, maxRadiusMeters, pixelRadius);

  assert.equal(proj.distance, 10);
  assert.equal(proj.isPinned, false);
  // Target is strictly North (-Z in 3D, which is -Y on the map)
  assert.ok(Math.abs(proj.x) < 0.001, 'x should be 0');
  assert.ok(proj.y < 0, 'y should be negative (North)');
});

test('calculateMarkerProjection pins distant targets to outer rim', () => {
  // Target is 80m away, radar only covers 50m
  const player = { x: 0, z: 0 };
  const target = { x: 80, z: 0 }; // 80m East
  const maxRadiusMeters = 50;
  const pixelRadius = 100;

  const proj = calculateMarkerProjection(target, player, maxRadiusMeters, pixelRadius, 0.9);

  assert.equal(proj.distance, 80);
  assert.equal(proj.isPinned, true);
  // Pinned to 90px East (+X)
  assert.ok(Math.abs(proj.x - 90) < 0.001);
  assert.ok(Math.abs(proj.y) < 0.001);
});

test('calculatePlayerHeadingDeg maps 3D bearing to 2D compass degrees', () => {
  // Facing North in 3D is Math.PI -> Heading 0 deg
  const northHeading = calculatePlayerHeadingDeg(Math.PI);
  assert.ok(Math.abs(northHeading) < 0.001 || Math.abs(northHeading - 360) < 0.001);

  // Facing South in 3D is 0 -> Heading 180 deg
  const southHeading = calculatePlayerHeadingDeg(0);
  assert.ok(Math.abs(southHeading - 180) < 0.001);

  // Facing East in 3D is Math.PI / 2 -> Heading 90 deg
  const eastHeading = calculatePlayerHeadingDeg(Math.PI / 2);
  assert.ok(Math.abs(eastHeading - 90) < 0.001);

  // Facing West in 3D is -Math.PI / 2 -> Heading 270 deg
  const westHeading = calculatePlayerHeadingDeg(-Math.PI / 2);
  assert.ok(Math.abs(westHeading - 270) < 0.001);
});

test('ZOOM_LEVELS define consistent progression', () => {
  assert.ok(ZOOM_LEVELS.near.radiusMeters < ZOOM_LEVELS.mid.radiusMeters);
  assert.ok(ZOOM_LEVELS.mid.radiusMeters < ZOOM_LEVELS.far.radiusMeters);
});
