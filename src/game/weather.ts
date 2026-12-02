export type WeatherCondition = 'sunny' | 'rainy' | 'foggy';

export interface WeatherPreset {
  id: WeatherCondition;
  label: string;
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  rimHex: number;
  rimIntensity: number;
  exposure: number;
  sunGlowStrength: number;
  cloudDensity: number;
  rainOpacity: number;
  mistOpacity: number;
}

export interface InterpolatedWeather {
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  rimHex: number;
  rimIntensity: number;
  exposure: number;
  sunGlowStrength: number;
  cloudDensity: number;
  rainOpacity: number;
  mistOpacity: number;
}

export const WEATHER_PRESETS: Record<WeatherCondition, WeatherPreset> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    skyTopHex: 0x38bdf8,
    skyHorizonHex: 0xbae6fd,
    fogHex: 0xbae6fd,
    fogDensity: 0.0055,
    hemiSkyHex: 0xdbeafe,
    hemiGroundHex: 0x64748b,
    hemiIntensity: 0.95,
    sunHex: 0xffedd5,
    sunIntensity: 1.85,
    rimHex: 0xbae6fd,
    rimIntensity: 0.45,
    exposure: 1.1,
    sunGlowStrength: 1.0,
    cloudDensity: 0.22,
    rainOpacity: 0.0,
    mistOpacity: 0.0,
  },
  rainy: {
    id: 'rainy',
    label: 'Rainy',
    skyTopHex: 0x1e293b,
    skyHorizonHex: 0x475569,
    fogHex: 0x475569,
    fogDensity: 0.017,
    hemiSkyHex: 0x94a3b8,
    hemiGroundHex: 0x334155,
    hemiIntensity: 0.78,
    sunHex: 0xcbd5e1,
    sunIntensity: 0.58,
    rimHex: 0x7dd3fc,
    rimIntensity: 0.42,
    exposure: 0.88,
    sunGlowStrength: 0.03,
    cloudDensity: 0.92,
    rainOpacity: 0.92,
    mistOpacity: 0.28,
  },
  foggy: {
    id: 'foggy',
    label: 'Foggy',
    skyTopHex: 0x8c9bad,
    skyHorizonHex: 0xdbe3ec,
    fogHex: 0xdbe3ec,
    fogDensity: 0.038,
    hemiSkyHex: 0xe2e8f0,
    hemiGroundHex: 0x64748b,
    hemiIntensity: 0.95,
    sunHex: 0xf1f5f9,
    sunIntensity: 0.72,
    rimHex: 0xe2e8f0,
    rimIntensity: 0.28,
    exposure: 0.98,
    sunGlowStrength: 0.08,
    cloudDensity: 0.85,
    rainOpacity: 0.0,
    mistOpacity: 0.85,
  },
};

/**
 * Maps each milestone stage in Arky's Journey to a dynamic weather state:
 * 1 Makaturing -> Sunny morning start
 * 2 SM Megamall -> Foggy city mist
 * 3 Gongfu Hotpot -> Rainy cozy shower
 * 4 Tatalon -> Foggy twilight mist
 * 5 World Vision -> Rainy afternoon
 * 6 QC House / Completed -> Sunny safe-harbor finale
 */
export function getWeatherForMilestone(
  milestoneId: number,
  allCompleted: boolean = false
): WeatherCondition {
  if (allCompleted) return 'sunny';
  switch (milestoneId) {
    case 1:
      return 'sunny';
    case 2:
      return 'foggy';
    case 3:
      return 'rainy';
    case 4:
      return 'foggy';
    case 5:
      return 'rainy';
    case 6:
    default:
      return 'sunny';
  }
}

export interface WeatherToastData {
  condition: WeatherCondition;
  title: string;
  subtitle: string;
}

export function buildWeatherChangeToast(
  from: WeatherCondition,
  to: WeatherCondition,
  destinationName?: string
): WeatherToastData | null {
  if (from === to) return null;

  const target = destinationName?.trim();
  switch (to) {
    case 'foggy':
      return {
        condition: 'foggy',
        title: 'Foggy Mist',
        subtitle: target ? `Cool mist rolls toward ${target}` : 'Soft mist drifts across the parkway',
      };
    case 'rainy':
      return {
        condition: 'rainy',
        title: 'Rainy Showers',
        subtitle: target ? `Rain showers arrive for ${target}` : 'Gentle rain begins to fall',
      };
    case 'sunny':
    default:
      return {
        condition: 'sunny',
        title: 'Clear & Sunny',
        subtitle: target ? `Skies brighten for ${target}` : 'Warm sunlight clears the sky',
      };
  }
}

export function lerpNumber(a: number, b: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return a + (b - a) * clamped;
}

export function lerpHexColor(hexA: number, hexB: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const rA = (hexA >> 16) & 0xff;
  const gA = (hexA >> 8) & 0xff;
  const bA = hexA & 0xff;

  const rB = (hexB >> 16) & 0xff;
  const gB = (hexB >> 8) & 0xff;
  const bB = hexB & 0xff;

  const r = Math.round(rA + (rB - rA) * clamped);
  const g = Math.round(gA + (gB - gA) * clamped);
  const b = Math.round(bA + (bB - bA) * clamped);

  return (r << 16) | (g << 8) | b;
}

export function interpolateWeatherVisuals(
  from: WeatherCondition,
  to: WeatherCondition,
  t: number
): InterpolatedWeather {
  const a = WEATHER_PRESETS[from];
  const b = WEATHER_PRESETS[to];
  const clamped = Math.max(0, Math.min(1, t));

  return {
    skyTopHex: lerpHexColor(a.skyTopHex, b.skyTopHex, clamped),
    skyHorizonHex: lerpHexColor(a.skyHorizonHex, b.skyHorizonHex, clamped),
    fogHex: lerpHexColor(a.fogHex, b.fogHex, clamped),
    fogDensity: lerpNumber(a.fogDensity, b.fogDensity, clamped),
    hemiSkyHex: lerpHexColor(a.hemiSkyHex, b.hemiSkyHex, clamped),
    hemiGroundHex: lerpHexColor(a.hemiGroundHex, b.hemiGroundHex, clamped),
    hemiIntensity: lerpNumber(a.hemiIntensity, b.hemiIntensity, clamped),
    sunHex: lerpHexColor(a.sunHex, b.sunHex, clamped),
    sunIntensity: lerpNumber(a.sunIntensity, b.sunIntensity, clamped),
    rimHex: lerpHexColor(a.rimHex, b.rimHex, clamped),
    rimIntensity: lerpNumber(a.rimIntensity, b.rimIntensity, clamped),
    exposure: lerpNumber(a.exposure, b.exposure, clamped),
    sunGlowStrength: lerpNumber(a.sunGlowStrength, b.sunGlowStrength, clamped),
    cloudDensity: lerpNumber(a.cloudDensity, b.cloudDensity, clamped),
    rainOpacity: lerpNumber(a.rainOpacity, b.rainOpacity, clamped),
    mistOpacity: lerpNumber(a.mistOpacity, b.mistOpacity, clamped),
  };
}
