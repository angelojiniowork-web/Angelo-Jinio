import React from 'react';
import { Milestone, InventoryItem } from '../game/types.ts';
import { SurfaceType } from '../game/surfaces.ts';
import { WeatherCondition, WeatherToastData } from '../game/weather.ts';
import { MiniMap } from './MiniMap.tsx';
import { Volume2, VolumeX, MapPin, Sparkles, Pause, Camera, Sun, CloudRain, CloudFog } from 'lucide-react';

interface HUDProps {
  activeMilestone: Milestone;
  nextPersonLabel?: string;
  milestones: Milestone[];
  playerCoords: { x: number; y: number; z: number; bearing: number; surface?: SurfaceType };
  distanceToActive: number;
  bearingToActive: number;
  interactionPrompt: string | null;
  inventory: InventoryItem[];
  isMuted: boolean;
  onToggleMute: () => void;
  onPause?: () => void;
  onEnterPhotoMode?: () => void;
  onOpenMilestoneList?: () => void;
  notificationMessage?: string | null;
  weatherToast?: WeatherToastData | null;
  hideBottomBar?: boolean;
  weather?: WeatherCondition;
  flowersGiven?: boolean;
}

export const HUD: React.FC<HUDProps> = ({
  activeMilestone,
  nextPersonLabel,
  milestones,
  playerCoords,
  distanceToActive,
  bearingToActive,
  interactionPrompt,
  inventory,
  isMuted,
  onToggleMute,
  onPause,
  onEnterPhotoMode,
  notificationMessage,
  weatherToast,
  hideBottomBar = false,
  weather = 'sunny',
  flowersGiven = false,
}) => {
  const weatherMeta =
    weather === 'rainy'
      ? { label: 'Rainy', icon: CloudRain, badgeCls: 'bg-sky-500/20 text-sky-300 border-sky-400/30' }
      : weather === 'foggy'
      ? { label: 'Foggy', icon: CloudFog, badgeCls: 'bg-slate-400/20 text-slate-200 border-slate-300/30' }
      : { label: 'Sunny', icon: Sun, badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-400/30' };
  const WeatherIcon = weatherMeta.icon;

  const toastMeta =
    weatherToast?.condition === 'rainy'
      ? {
          icon: CloudRain,
          borderCls: 'border-sky-400/30',
          iconWrapCls: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
        }
      : weatherToast?.condition === 'foggy'
      ? {
          icon: CloudFog,
          borderCls: 'border-slate-300/25',
          iconWrapCls: 'bg-slate-400/15 text-slate-200 border-slate-300/25',
        }
      : {
          icon: Sun,
          borderCls: 'border-amber-400/30',
          iconWrapCls: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
        };
  const ToastIcon = toastMeta.icon;

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-20 flex flex-col justify-between p-4 md:p-6 font-sans">
      {/* Top Bar: Objective Bar + Circular Mini-Map Radar + Sound & Pause */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Column: Active Objective Banner + Subtle Weather Shift Toast */}
        <div className="flex flex-col items-start gap-2.5 max-w-md">
          <div className="pointer-events-auto bg-slate-900/95 text-white px-4 py-3 rounded-2xl shadow-xl border border-white/10 flex items-center gap-3 w-full">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 font-bold tabular-nums shrink-0">
              {activeMilestone.id}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-amber-400 font-medium tracking-wide uppercase">
                <MapPin className="w-3.5 h-3.5" />
                <span>Current Destination</span>
                <span className="text-white/40">·</span>
                <span className="text-white/70 tabular-nums">{Math.round(distanceToActive)}m away</span>
                <span
                  data-testid="weather-indicator"
                  className={`ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold normal-case tracking-normal ${weatherMeta.badgeCls}`}
                >
                  <WeatherIcon className="w-3 h-3" />
                  <span>{weatherMeta.label}</span>
                </span>
              </div>
              <div className="text-base font-semibold truncate text-white">
                {activeMilestone.name}
              </div>
              <div className="text-xs text-slate-300 truncate flex items-center gap-1.5">
                {nextPersonLabel && (
                  <>
                    <span className="text-amber-300 font-semibold">Next: {nextPersonLabel}</span>
                    <span className="text-white/30">·</span>
                  </>
                )}
                <span className="truncate">{activeMilestone.tagline}</span>
              </div>
            </div>
          </div>

          {weatherToast && (
            <div
              data-testid="weather-toast"
              role="status"
              aria-live="polite"
              className={`bg-slate-950/90 text-slate-100 px-3.5 py-2 rounded-xl shadow-lg border ${toastMeta.borderCls} flex items-center gap-2.5`}
            >
              <div
                className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${toastMeta.iconWrapCls}`}
              >
                <ToastIcon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 leading-tight">
                  {weatherToast.title}
                </div>
                <div className="text-[11px] text-slate-300 leading-tight mt-0.5">
                  {weatherToast.subtitle}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Circular Mini-Map Radar Overlay + Sound + Pause */}
        <div className="flex items-start gap-2.5 pointer-events-auto">
          {/* Circular Mini-Map Component Overlay */}
          <MiniMap
            playerCoords={playerCoords}
            milestones={milestones}
            activeMilestone={activeMilestone}
          />

          <div className="flex flex-col gap-2">
            {/* Sound Toggle Button */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-11 h-11 bg-slate-900/95 hover:bg-slate-800 text-white rounded-2xl flex items-center justify-center shadow-xl border border-white/10 transition-colors shrink-0 cursor-pointer"
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label="Toggle Audio"
            >
              {isMuted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
            </button>

            {/* Photo Mode Button */}
            {onEnterPhotoMode && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEnterPhotoMode();
                }}
                data-testid="photo-mode-btn"
                className="w-11 h-11 bg-slate-900/95 hover:bg-slate-800 text-white rounded-2xl flex items-center justify-center shadow-xl border border-white/10 transition-colors shrink-0 cursor-pointer"
                title="Photo Mode (C)"
                aria-label="Enter Photo Mode"
              >
                <Camera className="w-5 h-5 text-sky-300" />
              </button>
            )}

            {/* Pause Toggle Button */}
            {onPause && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                data-testid="pause-btn"
                className="w-11 h-11 bg-slate-900/95 hover:bg-slate-800 text-white rounded-2xl flex items-center justify-center shadow-xl border border-white/10 transition-colors shrink-0 cursor-pointer"
                title="Pause Journey (Esc / P)"
                aria-label="Pause Journey"
              >
                <Pause className="w-5 h-5 text-amber-300" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Floating System Notification Toast */}
      {notificationMessage && (
        <div className="self-center pointer-events-auto bg-amber-500/95 text-slate-950 px-5 py-2.5 rounded-xl shadow-2xl font-medium text-sm flex items-center gap-2 border border-amber-300">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{notificationMessage}</span>
        </div>
      )}

      {/* Center Dynamic Interaction Prompt */}
      {interactionPrompt && (
        <div className="self-center pointer-events-auto mb-12">
          <div className="bg-slate-950/95 text-white px-6 py-3 rounded-full border border-amber-400/80 shadow-2xl flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center shadow-sm">
              E
            </span>
            <span className="text-sm font-semibold tracking-wide text-slate-100">
              {interactionPrompt}
            </span>
          </div>
        </div>
      )}

      {/* Bottom Area: Inventory Bar + Controls Overview (hidden during active Voice Dialogue to prevent overlap) */}
      {!hideBottomBar && (
        <div className="flex flex-col sm:flex-row items-end sm:items-center justify-between gap-4 mb-36 md:mb-0">
          {/* Inventory Items Tray */}
          <div className="pointer-events-auto bg-slate-900/95 text-white p-2.5 rounded-2xl shadow-xl border border-white/10 flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2">
              Items
            </span>
            <div className="flex items-center gap-1.5">
              {milestones.map((m) => {
                const isGeloFlowerGift = m.id === 6 && flowersGiven;
                const collected =
                  isGeloFlowerGift || inventory.some((item) => item.id === m.inventoryItem?.id);
                const slotIcon = isGeloFlowerGift ? '💐' : m.inventoryItem?.icon || '🔒';
                const tooltipTitle = isGeloFlowerGift
                  ? 'Bouquet of Forever Flowers'
                  : m.inventoryItem?.name;
                const tooltipDesc = isGeloFlowerGift
                  ? 'Fresh roses, tulips, and warm blooms gifted to you by Gelo after completing the whole journey.'
                  : m.inventoryItem?.description;

                return (
                  <div
                    key={m.id}
                    data-testid={isGeloFlowerGift ? 'flower-gift-slot' : undefined}
                    className={`relative group w-9 h-9 rounded-xl flex items-center justify-center text-lg border transition-all ${
                      isGeloFlowerGift
                        ? 'bg-rose-500/25 border-rose-400/70 text-rose-200 shadow-md'
                        : collected
                        ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 shadow-md'
                        : 'bg-slate-800/40 border-slate-700/40 text-slate-600 opacity-40'
                    }`}
                    title={tooltipTitle || m.name}
                  >
                    <span>{slotIcon}</span>

                    {/* Tooltip on hover */}
                    {collected && tooltipTitle && (
                      <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-48 bg-slate-950 text-white text-xs p-2.5 rounded-xl shadow-2xl border border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-30">
                        <div className={`font-semibold ${isGeloFlowerGift ? 'text-rose-300' : 'text-amber-300'}`}>
                          {tooltipTitle}
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{tooltipDesc}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop Controls Hint Pill */}
          <div className="hidden md:flex pointer-events-auto bg-slate-900/92 text-slate-300 text-xs px-4 py-2.5 rounded-xl border border-white/10 items-center gap-3">
            <span className="font-medium text-white">Controls:</span>
            <span><kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300 font-mono">WASD</kbd> Move</span>
            <span><kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300 font-mono">Shift</kbd> Sprint</span>
            <span><kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300 font-mono">E</kbd> Interact</span>
            <span><kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300 font-mono">C</kbd> Photo</span>
            <span><kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-300 font-mono">Esc</kbd> Pause</span>
          </div>
        </div>
      )}
    </div>
  );
};
