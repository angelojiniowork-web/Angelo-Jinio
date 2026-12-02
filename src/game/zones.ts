import { getDistance2D } from './milestones.ts';

export type ZoneId =
  | 'makaturing'
  | 'megamall'
  | 'gongfu'
  | 'tatalon'
  | 'worldvision'
  | 'home_qc'
  | 'neighborhood';

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  subtitle: string;
  center: [number, number, number];
  radius: number;
  description: string;
}

export const GAME_ZONES: Record<ZoneId, ZoneDefinition> = {
  makaturing: {
    id: 'makaturing',
    name: 'Makaturing Apartment',
    subtitle: 'Suburban Breeze & Fresh Beginnings',
    center: [0, 0, 0],
    radius: 18,
    description: 'Gentle suburban breeze, morning wind rustle, and quiet apartment beginnings.',
  },
  megamall: {
    id: 'megamall',
    name: 'SM Megamall',
    subtitle: 'Mall Chatter & Electric First Glance',
    center: [35, 0, 20],
    radius: 20,
    description: 'Bustling modern commercial murmur, air conditioning whoosh, and reflective glass sheen.',
  },
  gongfu: {
    id: 'gongfu',
    name: 'Gongfu Hotpot',
    subtitle: 'Sizzling Broth & Oriental Comfort',
    center: [60, 0, -15],
    radius: 18,
    description: 'Bubbling broth sizzle, warm copper cauldrons, and traditional Chinese acoustic resonance.',
  },
  tatalon: {
    id: 'tatalon',
    name: 'Tatalon Flower Lane',
    subtitle: 'Cozy Residential Arbor & Wind Chimes',
    center: [20, 0, -45],
    radius: 18,
    description: 'Fairy light shimmer, fluttering flags, and warm neighborhood chimes.',
  },
  worldvision: {
    id: 'worldvision',
    name: 'World Vision Corporate HQ',
    subtitle: 'Inspiring Ambient Pad & Dedicated Purpose',
    center: [-25, 0, -35],
    radius: 20,
    description: 'Contemporary steel-and-glass ambient pads, purposeful chimes, and professional clarity.',
  },
  home_qc: {
    id: 'home_qc',
    name: 'QC Residence (Safe Harbor)',
    subtitle: 'Acoustic Guitar & Cozy Home Warmth',
    center: [-40, 0, 15],
    radius: 18,
    description: 'Gentle acoustic guitar arpeggios, velvet sofa comfort, and soft cat purrs.',
  },
  neighborhood: {
    id: 'neighborhood',
    name: 'Connecting Parkway',
    subtitle: 'Open Trail & Distant Chimes',
    center: [0, 0, 0],
    radius: 999,
    description: 'Open green landscape, cobblestone trails, and peaceful background birds.',
  },
};

/**
 * Determines which zone the player is currently inside based on 2D X-Z distance.
 */
export function getZoneAtPosition(pos: { x: number; z: number }): ZoneId {
  const specificZones: ZoneId[] = [
    'home_qc',
    'gongfu',
    'megamall',
    'worldvision',
    'tatalon',
    'makaturing',
  ];

  for (const zoneId of specificZones) {
    const zone = GAME_ZONES[zoneId];
    const dist = getDistance2D(pos, { x: zone.center[0], y: 0, z: zone.center[2] });
    if (dist <= zone.radius) {
      return zoneId;
    }
  }

  return 'neighborhood';
}

/**
 * Calculates continuous cross-fade blend weights [0.0 to 1.0] for all zones based on player position.
 * This allows natural audio cross-fading where the nearest zone smoothly fades in as you approach.
 */
export function calculateZoneWeights(
  pos: { x: number; z: number },
  fadeMargin: number = 8
): Record<ZoneId, number> {
  const specificZones: ZoneId[] = [
    'makaturing',
    'megamall',
    'gongfu',
    'tatalon',
    'worldvision',
    'home_qc',
  ];

  const weights: Record<ZoneId, number> = {
    makaturing: 0,
    megamall: 0,
    gongfu: 0,
    tatalon: 0,
    worldvision: 0,
    home_qc: 0,
    neighborhood: 0,
  };

  let maxZoneWeight = 0;

  for (const zoneId of specificZones) {
    const zone = GAME_ZONES[zoneId];
    const dist = getDistance2D(pos, { x: zone.center[0], y: 0, z: zone.center[2] });

    if (dist <= zone.radius) {
      // Inside zone core
      weights[zoneId] = 1.0;
    } else if (dist < zone.radius + fadeMargin) {
      // In fade margin zone
      const t = (dist - zone.radius) / fadeMargin;
      weights[zoneId] = Math.max(0, 1.0 - t);
    } else {
      weights[zoneId] = 0;
    }

    if (weights[zoneId] > maxZoneWeight) {
      maxZoneWeight = weights[zoneId];
    }
  }

  // Neighborhood fills the remaining weight when not fully inside a landmark zone
  weights.neighborhood = Math.max(0, 1.0 - maxZoneWeight);

  return weights;
}
