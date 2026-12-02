/**
 * Mini-map projection & coordinate math
 * Pure mathematical functions for converting 3D world coordinates (X-Z plane)
 * to 2D circular radar coordinates with edge-pinning and heading orientation.
 */

export interface MapPoint {
  x: number;
  z: number;
}

export interface MarkerProjection {
  /** Relative pixel X from mini-map center (-pixelRadius to +pixelRadius) */
  x: number;
  /** Relative pixel Y from mini-map center (-pixelRadius to +pixelRadius, where -Y is North / -Z) */
  y: number;
  /** Direct 2D Euclidean distance in world meters */
  distance: number;
  /** True if the target lies outside maxRadiusMeters and is pinned to the radar rim */
  isPinned: boolean;
  /** Angle in radians on the 2D radar plane */
  angleRad: number;
}

/**
 * Projects a 3D world coordinate onto a 2D circular radar map centered at playerPos.
 *
 * @param targetWorldPos Target destination [X, Z] in 3D world units
 * @param playerWorldPos Player [X, Z] in 3D world units
 * @param maxRadiusMeters Radius in meters displayed within the circular radar
 * @param pixelRadius Pixel radius of the mini-map circle
 * @param pinMargin Percentage of pixelRadius to place edge-pinned markers (default 0.90)
 */
export function calculateMarkerProjection(
  targetWorldPos: MapPoint,
  playerWorldPos: MapPoint,
  maxRadiusMeters: number,
  pixelRadius: number,
  pinMargin: number = 0.90
): MarkerProjection {
  const deltaX = targetWorldPos.x - playerWorldPos.x;
  const deltaZ = targetWorldPos.z - playerWorldPos.z;

  const distance = Math.hypot(deltaX, deltaZ);
  const angleRad = Math.atan2(deltaZ, deltaX);

  if (distance <= maxRadiusMeters && maxRadiusMeters > 0) {
    // Within visible radar radius
    const ratio = distance / maxRadiusMeters;
    const r = ratio * (pixelRadius * pinMargin);
    const x = Math.cos(angleRad) * r;
    const y = Math.sin(angleRad) * r;

    return {
      x,
      y,
      distance,
      isPinned: false,
      angleRad,
    };
  }

  // Outside radar radius -> Pin to circumference with margin
  const clampedRadius = pixelRadius * pinMargin;
  const x = Math.cos(angleRad) * clampedRadius;
  const y = Math.sin(angleRad) * clampedRadius;

  return {
    x,
    y,
    distance,
    isPinned: true,
    angleRad,
  };
}

/**
 * Converts 3D character rotation bearing to 2D map heading angle (degrees)
 * where 0 deg points North (-Z), 90 deg points East (+X),
 * 180 deg points South (+Z), and 270 deg points West (-X).
 */
export function calculatePlayerHeadingDeg(playerBearing: number): number {
  let deg = ((Math.PI - playerBearing) * 180) / Math.PI;
  // Normalize to [0, 360)
  deg = (deg % 360 + 360) % 360;
  return deg;
}

export type ZoomLevel = 'near' | 'mid' | 'far';

export const ZOOM_LEVELS: Record<ZoomLevel, { label: string; radiusMeters: number }> = {
  near: { label: '50m', radiusMeters: 50 },
  mid: { label: '100m', radiusMeters: 100 },
  far: { label: '200m', radiusMeters: 200 },
};
