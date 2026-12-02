/**
 * Pure 3D Path Guide Math Helpers
 * Computes ground path waypoints, ribbon endpoints, and directional chevron transforms
 * from Arky's current position to the next milestone NPC.
 */

export interface Point2D {
  x: number;
  z: number;
}

export interface GuideSamplePoint {
  x: number;
  z: number;
  distanceFromStart: number;
}

export interface ChevronPlacement {
  x: number;
  z: number;
  yaw: number;
  normalizedProgress: number;
}

/**
 * Computes trimmed start & end coordinates on the X-Z ground plane so the line guide
 * begins slightly in front of Arky and ends cleanly in front of the target NPC.
 */
export function computeGuideEndpoints(
  playerPos: Point2D,
  targetPos: Point2D,
  startMargin: number = 0.85,
  endMargin: number = 1.1
): {
  visible: boolean;
  start: Point2D;
  end: Point2D;
  totalDistance: number;
  trimmedLength: number;
  yaw: number;
} {
  const dx = targetPos.x - playerPos.x;
  const dz = targetPos.z - playerPos.z;
  const totalDistance = Math.hypot(dx, dz);

  if (totalDistance <= startMargin + endMargin + 0.35) {
    return {
      visible: false,
      start: { ...playerPos },
      end: { ...targetPos },
      totalDistance,
      trimmedLength: 0,
      yaw: 0,
    };
  }

  const dirX = dx / totalDistance;
  const dirZ = dz / totalDistance;

  const start = {
    x: playerPos.x + dirX * startMargin,
    z: playerPos.z + dirZ * startMargin,
  };
  const end = {
    x: targetPos.x - dirX * endMargin,
    z: targetPos.z - dirZ * endMargin,
  };

  return {
    visible: true,
    start,
    end,
    totalDistance,
    trimmedLength: Math.max(0, totalDistance - startMargin - endMargin),
    yaw: Math.atan2(dirX, dirZ),
  };
}

/**
 * Samples evenly spaced points along the ground path between trimmed start and end.
 */
export function sampleGuidePathPoints(
  start: Point2D,
  end: Point2D,
  segmentCount: number = 24
): GuideSamplePoint[] {
  const count = Math.max(2, segmentCount);
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const totalLen = Math.hypot(dx, dz);

  const points: GuideSamplePoint[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    points.push({
      x: start.x + dx * t,
      z: start.z + dz * t,
      distanceFromStart: totalLen * t,
    });
  }
  return points;
}

/**
 * Computes evenly spaced 3D chevron arrow placements along the path pointing toward the destination.
 */
export function computeChevronPlacements(
  start: Point2D,
  end: Point2D,
  spacingMeters: number = 4.2,
  maxChevrons: number = 22
): ChevronPlacement[] {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 1.5) return [];

  const yaw = Math.atan2(dx, dz);
  const rawCount = Math.floor(length / Math.max(1.0, spacingMeters));
  const count = Math.max(1, Math.min(maxChevrons, rawCount));

  const placements: ChevronPlacement[] = [];
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    placements.push({
      x: start.x + dx * t,
      z: start.z + dz * t,
      yaw,
      normalizedProgress: t,
    });
  }
  return placements;
}
