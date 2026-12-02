import React from 'react';
import { Play, RotateCcw, Home, Pause } from 'lucide-react';

interface PauseModalProps {
  completedCount: number;
  totalMilestones: number;
  collectedCount: number;
  currentDestination: string;
  nextPerson: string;
  distanceMeters: number;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  completedCount,
  totalMilestones,
  collectedCount,
  currentDestination,
  nextPerson,
  distanceMeters,
  onResume,
  onRestart,
  onBackToTitle,
}) => {
  return (
    <div
      data-testid="pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/82"
    >
      <div className="w-full max-w-md bg-slate-900 border border-white/15 rounded-3xl shadow-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
            <Pause className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Journey Paused</h2>
            <p className="text-xs text-slate-400">
              Press <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-amber-300 font-mono">Esc</kbd> or Resume to continue
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3 text-center">
            <div className="text-[11px] text-slate-400 uppercase tracking-wider font-medium">
              Stops
            </div>
            <div className="text-lg font-bold text-amber-300 tabular-nums mt-0.5">
              {completedCount}/{totalMilestones}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3 text-center">
            <div className="text-[11px] text-slate-400 uppercase tracking-wider font-medium">
              Items
            </div>
            <div className="text-lg font-bold text-emerald-300 tabular-nums mt-0.5">
              {collectedCount}/{totalMilestones}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-800/90 border border-white/10 p-3 text-center">
            <div className="text-[11px] text-slate-400 uppercase tracking-wider font-medium">
              Distance
            </div>
            <div className="text-lg font-bold text-sky-300 tabular-nums mt-0.5">
              {Math.round(distanceMeters)}m
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-950/75 border border-white/10 px-4 py-3 mb-6">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Next Stop
          </div>
          <div className="text-sm font-semibold text-white mt-0.5 truncate">
            {currentDestination}
          </div>
          <div className="text-xs text-amber-300 mt-0.5 truncate">
            Look for: {nextPerson}
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="resume-btn"
            onClick={onResume}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume Journey</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="restart-btn"
              onClick={onRestart}
              className="py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              data-testid="title-btn"
              onClick={onBackToTitle}
              className="py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Title Screen</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
