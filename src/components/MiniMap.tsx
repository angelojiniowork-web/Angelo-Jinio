import React, { useState } from 'react';
import { Milestone } from '../game/types.ts';
import { SurfaceType } from '../game/surfaces.ts';
import {
  calculateMarkerProjection,
  calculatePlayerHeadingDeg,
  ZOOM_LEVELS,
  ZoomLevel,
} from '../game/miniMapMath.ts';
import { MapPin, Navigation, ZoomIn, ChevronDown, ChevronUp, Check, Lock } from 'lucide-react';

interface MiniMapProps {
  playerCoords: {
    x: number;
    y: number;
    z: number;
    bearing: number;
    surface?: SurfaceType;
  };
  milestones: Milestone[];
  activeMilestone: Milestone;
}

export const MiniMap: React.FC<MiniMapProps> = ({
  playerCoords,
  milestones,
  activeMilestone,
}) => {
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('mid');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [hoveredMilestone, setHoveredMilestone] = useState<Milestone | null>(null);

  const zoomConfig = ZOOM_LEVELS[zoomLevel];
  const maxRadiusMeters = zoomConfig.radiusMeters;

  // Radar geometry
  const radarDiameter = 176; // px
  const center = radarDiameter / 2; // 88px
  const radarRadius = 76; // usable plotting radius in px

  const playerHeading = calculatePlayerHeadingDeg(playerCoords.bearing);

  // Cycle zoom: near (50m) -> mid (100m) -> far (200m) -> near
  const cycleZoom = () => {
    if (zoomLevel === 'near') setZoomLevel('mid');
    else if (zoomLevel === 'mid') setZoomLevel('far');
    else setZoomLevel('near');
  };

  // Convert main parkway lines to SVG coords
  // Main North-South parkway at X = 10
  const parkwayScreenX = center + ((10 - playerCoords.x) / maxRadiusMeters) * (radarRadius * 0.9);
  // Cross East-West avenue at Z = 5
  const avenueScreenY = center + ((5 - playerCoords.z) / maxRadiusMeters) * (radarRadius * 0.9);

  return (
    <div className="relative pointer-events-auto select-none font-sans flex flex-col items-end">
      {/* Mini-map Container Card */}
      <div className="bg-slate-900/95 text-white rounded-3xl p-3 shadow-2xl border border-white/10 flex flex-col items-center">
        {/* Top Control Bar */}
        <div className="w-full flex items-center justify-between gap-2 px-1 mb-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-300 font-medium">
            <Navigation className="w-3.5 h-3.5 text-amber-400 rotate-45" />
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-200">
              Radar
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Zoom toggle button */}
            {!isCollapsed && (
              <button
                onClick={cycleZoom}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-mono tabular-nums text-amber-300 border border-slate-700 transition-colors flex items-center gap-1"
                title={`Current zoom: ${zoomConfig.label}. Click to cycle.`}
                aria-label="Change Radar Zoom"
              >
                <ZoomIn className="w-3 h-3 text-slate-400" />
                <span>{zoomConfig.label}</span>
              </button>
            )}

            {/* Collapse / Expand toggle button */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 flex items-center justify-center transition-colors"
              title={isCollapsed ? 'Expand Mini-map' : 'Collapse Mini-map'}
              aria-label="Toggle Mini-map Visibility"
            >
              {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Collapsed State: Compact Location Pill */}
        {isCollapsed ? (
          <div className="flex items-center gap-2 px-2 py-1 text-xs">
            <span className="font-mono tabular-nums text-[10px] text-slate-400">
              X:{playerCoords.x} Z:{playerCoords.z}
            </span>
            <span className="text-white/30">·</span>
            <span className="text-[11px] font-medium text-amber-300">
              {activeMilestone.name}
            </span>
          </div>
        ) : (
          /* Expanded Circular Radar */
          <div className="relative" style={{ width: radarDiameter, height: radarDiameter }}>
            {/* SVG Radar Visuals */}
            <svg
              width={radarDiameter}
              height={radarDiameter}
              className="absolute inset-0 rounded-full"
              style={{ clipPath: 'circle(50% at 50% 50%)' }}
            >
              <defs>
                {/* Radial radar grid background */}
                <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.95" />
                  <stop offset="70%" stopColor="#0f172a" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#1e293b" stopOpacity="0.9" />
                </radialGradient>

                <linearGradient id="activeBeam" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Radar Base Background */}
              <circle cx={center} cy={center} r={center} fill="url(#radarGlow)" />

              {/* Parkway Trails Background Visualization */}
              {/* North-South Parkway (X = 10) */}
              <line
                x1={parkwayScreenX}
                y1={0}
                x2={parkwayScreenX}
                y2={radarDiameter}
                stroke="#cbd5e1"
                strokeWidth={5}
                strokeOpacity={0.16}
                strokeDasharray="4 2"
              />
              {/* Cross Avenue (Z = 5) */}
              <line
                x1={0}
                y1={avenueScreenY}
                x2={radarDiameter}
                y2={avenueScreenY}
                stroke="#cbd5e1"
                strokeWidth={5}
                strokeOpacity={0.16}
                strokeDasharray="4 2"
              />

              {/* Concentric Range Rings */}
              <circle
                cx={center}
                cy={center}
                r={radarRadius * 0.33}
                fill="none"
                stroke="#475569"
                strokeWidth={1}
                strokeDasharray="2 3"
                opacity={0.4}
              />
              <circle
                cx={center}
                cy={center}
                r={radarRadius * 0.66}
                fill="none"
                stroke="#475569"
                strokeWidth={1}
                strokeDasharray="2 3"
                opacity={0.5}
              />
              <circle
                cx={center}
                cy={center}
                r={radarRadius * 0.9}
                fill="none"
                stroke="#64748b"
                strokeWidth={1}
                opacity={0.6}
              />

              {/* Crosshair Center Lines */}
              <line
                x1={center}
                y1={12}
                x2={center}
                y2={radarDiameter - 12}
                stroke="#475569"
                strokeWidth={1}
                opacity={0.3}
              />
              <line
                x1={12}
                y1={center}
                x2={radarDiameter - 12}
                y2={center}
                stroke="#475569"
                strokeWidth={1}
                opacity={0.3}
              />
            </svg>

            {/* Cardinal Direction Indicators */}
            <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-slate-400 pointer-events-none">
              N
            </div>
            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-slate-500 pointer-events-none">
              S
            </div>
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-500 pointer-events-none">
              E
            </div>
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-500 pointer-events-none">
              W
            </div>

            {/* Plotted Destination Markers */}
            {milestones.map((milestone) => {
              const targetPos = { x: milestone.position[0], z: milestone.position[2] };
              const proj = calculateMarkerProjection(
                targetPos,
                { x: playerCoords.x, z: playerCoords.z },
                maxRadiusMeters,
                radarRadius,
                0.88
              );

              const isActive = milestone.id === activeMilestone.id;
              const isCompleted = milestone.completed;

              // Absolute pixel positions
              const markerLeft = center + proj.x;
              const markerTop = center + proj.y;

              return (
                <div
                  key={milestone.id}
                  className="absolute cursor-pointer transition-transform duration-150 hover:scale-125 z-10"
                  style={{
                    left: `${markerLeft}px`,
                    top: `${markerTop}px`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  onMouseEnter={() => setHoveredMilestone(milestone)}
                  onMouseLeave={() => setHoveredMilestone(null)}
                  title={`${milestone.id}. ${milestone.name} (${Math.round(proj.distance)}m away)`}
                >
                  {/* Active Destination Ring Highlight */}
                  {isActive && !isCompleted && (
                    <div className="absolute -inset-1 rounded-full bg-amber-400/25 ring-1 ring-amber-300/60 pointer-events-none" />
                  )}

                  {/* Marker Node Badge */}
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shadow-lg border transition-all ${
                      isActive
                        ? 'bg-amber-500 text-slate-950 border-white ring-2 ring-amber-400/80 scale-110'
                        : isCompleted
                        ? 'bg-emerald-600 text-white border-emerald-300/60'
                        : 'bg-slate-800 text-slate-300 border-slate-600'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3 h-3 stroke-[3]" />
                    ) : (
                      <span>{milestone.id}</span>
                    )}
                  </div>

                  {/* Edge-pinned outward chevron pointer */}
                  {proj.isPinned && (
                    <div
                      className="absolute inset-0 flex items-center justify-center pointer-events-none"
                      style={{
                        transform: `rotate(${proj.angleRad + Math.PI / 2}rad)`,
                      }}
                    >
                      <div className="w-1.5 h-1.5 bg-amber-400 rotate-45 -translate-y-3.5 shadow-sm" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Central Player Cursor (Arky) */}
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20 flex items-center justify-center"
              style={{
                transform: `translate(-50%, -50%) rotate(${playerHeading}deg)`,
              }}
            >
              {/* Player Forward Vision Cone */}
              <div
                className="absolute w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[24px] border-b-cyan-400/25 -translate-y-3.5"
                style={{
                  filter: 'drop-shadow(0 0 4px rgba(56, 189, 248, 0.4))',
                }}
              />

              {/* Player Arrow Marker */}
              <div className="relative w-4 h-4 flex items-center justify-center">
                <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[12px] border-b-cyan-400 shadow-md" />
              </div>
            </div>

            {/* Active Destination Hover Tooltip */}
            {hoveredMilestone && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-40 bg-slate-950/95 text-white p-2 rounded-xl shadow-2xl border border-white/15 pointer-events-none z-30 text-center">
                <div className="text-[11px] font-bold text-amber-300 truncate">
                  {hoveredMilestone.id}. {hoveredMilestone.name}
                </div>
                <div className="text-[10px] text-slate-300 flex items-center justify-center gap-1 mt-0.5 tabular-nums">
                  <MapPin className="w-3 h-3 text-amber-400" />
                  <span>
                    {Math.round(
                      Math.hypot(
                        hoveredMilestone.position[0] - playerCoords.x,
                        hoveredMilestone.position[2] - playerCoords.z
                      )
                    )}
                    m away
                  </span>
                </div>
                <div className="text-[9px] text-slate-400 mt-0.5 italic">
                  {hoveredMilestone.npcName}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer: Coordinates & Ground Surface */}
        {!isCollapsed && (
          <div className="w-full mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums">
            <span>
              X:{playerCoords.x} Z:{playerCoords.z}
            </span>
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                playerCoords.surface === 'wood'
                  ? 'bg-amber-900/60 text-amber-300'
                  : playerCoords.surface === 'concrete'
                  ? 'bg-slate-700/60 text-slate-200'
                  : 'bg-emerald-900/60 text-emerald-300'
              }`}
            >
              {playerCoords.surface || 'grass'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
