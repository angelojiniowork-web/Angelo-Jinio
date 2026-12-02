import test from 'node:test';
import assert from 'node:assert/strict';
import { detectSurfaceAt, SURFACE_REGIONS } from './surfaces.ts';

test('detectSurfaceAt identifies wood on Gongfu Hotpot deck', () => {
  assert.equal(detectSurfaceAt(60, -15), 'wood');
  assert.equal(detectSurfaceAt(56, -12), 'wood');
  assert.equal(detectSurfaceAt(63, -18), 'wood');
});

test('detectSurfaceAt identifies wood on QC Residence living room deck', () => {
  assert.equal(detectSurfaceAt(-40, 15), 'wood');
  assert.equal(detectSurfaceAt(-38, 12), 'wood');
  assert.equal(detectSurfaceAt(-44, 18), 'wood');
});

test('detectSurfaceAt identifies wood on Tatalon porch', () => {
  assert.equal(detectSurfaceAt(20, -40), 'wood');
  assert.equal(detectSurfaceAt(18, -45), 'wood');
});

test('detectSurfaceAt identifies concrete on Makaturing entrance walk', () => {
  // Arky starts at (0, 10), right on the Makaturing entrance walkway
  assert.equal(detectSurfaceAt(0, 10), 'concrete');
  assert.equal(detectSurfaceAt(0, 6), 'concrete');
  assert.equal(detectSurfaceAt(3, 4), 'concrete');
});

test('detectSurfaceAt identifies concrete on SM Megamall plaza', () => {
  assert.equal(detectSurfaceAt(35, 20), 'concrete');
  assert.equal(detectSurfaceAt(35, 26), 'concrete');
});

test('detectSurfaceAt identifies concrete on main cobblestone parkway', () => {
  assert.equal(detectSurfaceAt(10, 0), 'concrete');
  assert.equal(detectSurfaceAt(10, 50), 'concrete');
  assert.equal(detectSurfaceAt(10, -50), 'concrete');
});

test('detectSurfaceAt identifies concrete on cross avenue', () => {
  assert.equal(detectSurfaceAt(50, 5), 'concrete');
  assert.equal(detectSurfaceAt(-50, 5), 'concrete');
});

test('detectSurfaceAt falls back to grass on open meadow grounds', () => {
  assert.equal(detectSurfaceAt(0, 50), 'grass');
  assert.equal(detectSurfaceAt(-20, 0), 'grass');
  assert.equal(detectSurfaceAt(30, -30), 'grass');
  assert.equal(detectSurfaceAt(-60, -60), 'grass');
});
