import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEATHER_PRESETS,
  buildWeatherChangeToast,
  getWeatherForMilestone,
  interpolateWeatherVisuals,
  lerpHexColor,
} from './weather.ts';

test('getWeatherForMilestone transitions across sunny, foggy, and rainy across milestones', () => {
  assert.equal(getWeatherForMilestone(1, false), 'sunny');
  assert.equal(getWeatherForMilestone(2, false), 'foggy');
  assert.equal(getWeatherForMilestone(3, false), 'rainy');
  assert.equal(getWeatherForMilestone(4, false), 'foggy');
  assert.equal(getWeatherForMilestone(5, false), 'rainy');
  assert.equal(getWeatherForMilestone(6, false), 'sunny');
  assert.equal(getWeatherForMilestone(3, true), 'sunny');
});

test('WEATHER_PRESETS maintain physical contrast for fog density, rain, and mist', () => {
  assert.ok(WEATHER_PRESETS.foggy.fogDensity > WEATHER_PRESETS.rainy.fogDensity);
  assert.ok(WEATHER_PRESETS.rainy.fogDensity > WEATHER_PRESETS.sunny.fogDensity);

  assert.equal(WEATHER_PRESETS.sunny.rainOpacity, 0);
  assert.equal(WEATHER_PRESETS.foggy.rainOpacity, 0);
  assert.ok(WEATHER_PRESETS.rainy.rainOpacity > 0.5);

  assert.equal(WEATHER_PRESETS.sunny.mistOpacity, 0);
  assert.ok(WEATHER_PRESETS.foggy.mistOpacity > WEATHER_PRESETS.rainy.mistOpacity);
});

test('lerpHexColor and interpolateWeatherVisuals blend smoothly between weather states', () => {
  assert.equal(lerpHexColor(0x000000, 0xffffff, 0), 0x000000);
  assert.equal(lerpHexColor(0x000000, 0xffffff, 1), 0xffffff);
  assert.equal(lerpHexColor(0x000000, 0x6482a0, 0.5), 0x324150);

  const mid = interpolateWeatherVisuals('sunny', 'rainy', 0.5);
  assert.ok(
    mid.fogDensity > WEATHER_PRESETS.sunny.fogDensity &&
      mid.fogDensity < WEATHER_PRESETS.rainy.fogDensity
  );
  assert.ok(mid.rainOpacity > 0 && mid.rainOpacity < WEATHER_PRESETS.rainy.rainOpacity);
  assert.equal(interpolateWeatherVisuals('sunny', 'foggy', 1).fogDensity, WEATHER_PRESETS.foggy.fogDensity);
});

test('buildWeatherChangeToast returns null when condition is unchanged and subtle copy when changed', () => {
  assert.equal(buildWeatherChangeToast('sunny', 'sunny', 'Makaturing'), null);
  assert.equal(buildWeatherChangeToast('foggy', 'foggy', 'Tatalon'), null);

  const foggy = buildWeatherChangeToast('sunny', 'foggy', 'SM Megamall');
  assert.ok(foggy);
  assert.equal(foggy.condition, 'foggy');
  assert.equal(foggy.title, 'Foggy Mist');
  assert.ok(foggy.subtitle.includes('SM Megamall'));

  const rainy = buildWeatherChangeToast('foggy', 'rainy', 'Gongfu Hotpot');
  assert.ok(rainy);
  assert.equal(rainy.condition, 'rainy');
  assert.equal(rainy.title, 'Rainy Showers');
  assert.ok(rainy.subtitle.includes('Gongfu Hotpot'));

  const sunny = buildWeatherChangeToast('rainy', 'sunny', 'Gelo’s House in QC');
  assert.ok(sunny);
  assert.equal(sunny.condition, 'sunny');
  assert.equal(sunny.title, 'Clear & Sunny');
  assert.ok(sunny.subtitle.includes('Gelo’s House in QC'));
});
