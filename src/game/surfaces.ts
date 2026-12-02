export type SurfaceType = 'concrete' | 'grass' | 'wood';

export interface SurfaceRegion {
  name: string;
  type: SurfaceType;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const SURFACE_REGIONS: SurfaceRegion[] = [
  // --- Wood Surfaces ---
  {
    name: 'Gongfu Hotpot Wood Pavilion Deck',
    type: 'wood',
    minX: 54,
    maxX: 66,
    minZ: -21,
    maxZ: -9,
  },
  {
    name: 'QC Residence Hardwood Parquet & Patio Deck',
    type: 'wood',
    minX: -46,
    maxX: -34,
    minZ: 9,
    maxZ: 21,
  },
  {
    name: 'Tatalon Residential Timber Porch & Lane',
    type: 'wood',
    minX: 16,
    maxX: 24,
    minZ: -48,
    maxZ: -36,
  },

  // --- Concrete / Cobblestone Surfaces ---
  {
    name: 'Main North-South Cobblestone Parkway',
    type: 'concrete',
    minX: 7.5,
    maxX: 12.5,
    minZ: -100,
    maxZ: 85,
  },
  {
    name: 'Cross East-West Cobblestone Avenue',
    type: 'concrete',
    minX: -75,
    maxX: 95,
    minZ: 2.5,
    maxZ: 7.5,
  },
  {
    name: 'Makaturing Entrance Walk & Plaza',
    type: 'concrete',
    minX: -6.5,
    maxX: 6.5,
    minZ: 0,
    maxZ: 12,
  },
  {
    name: 'SM Megamall Commercial Concrete Plaza',
    type: 'concrete',
    minX: 26,
    maxX: 44,
    minZ: 14,
    maxZ: 32,
  },
  {
    name: 'World Vision Modern Concrete Walkway',
    type: 'concrete',
    minX: -32,
    maxX: -18,
    minZ: -42,
    maxZ: -26,
  },
];

/**
 * Pure function that determines the ground surface texture at coordinates (x, z).
 * Returns 'wood', 'concrete', or defaults to 'grass'.
 */
export function detectSurfaceAt(x: number, z: number): SurfaceType {
  // Check specific elevated decks (wood has highest priority)
  for (const region of SURFACE_REGIONS) {
    if (region.type === 'wood') {
      if (x >= region.minX && x <= region.maxX && z >= region.minZ && z <= region.maxZ) {
        return 'wood';
      }
    }
  }

  // Check stone / concrete paved walkways & plazas
  for (const region of SURFACE_REGIONS) {
    if (region.type === 'concrete') {
      if (x >= region.minX && x <= region.maxX && z >= region.minZ && z <= region.maxZ) {
        return 'concrete';
      }
    }
  }

  // Default natural open landscape
  return 'grass';
}
