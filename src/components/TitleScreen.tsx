import React, { useEffect } from 'react';
import { Play, Sparkles, MapPin, Heart } from 'lucide-react';

interface TitleScreenProps {
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/60 flex flex-col justify-between p-6 md:p-12 text-white select-none">
      {/* Top Brand Marker */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-amber-400">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>A 3D Interactive Web Adventure</span>
        </div>
        <div className="text-xs text-slate-400 font-mono">
          Three.js · WebGL
        </div>
      </div>

      {/* Center Hero Lockup */}
      <div className="max-w-2xl mx-auto text-center flex flex-col items-center my-auto">
        {/* Custom SVG Heart & Road Emblem */}
        <div className="w-20 h-20 mb-6 rounded-3xl bg-gradient-to-tr from-amber-500/20 via-rose-500/20 to-sky-500/20 border border-white/20 p-4 shadow-2xl flex items-center justify-center">
          <svg viewBox="0 0 48 48" className="w-full h-full" fill="none" stroke="currentColor">
            <path
              d="M24 38s-14-8.5-14-18a8 8 0 0 1 14-5 8 8 0 0 1 14 5c0 9.5-14 18-14 18z"
              className="fill-rose-500/30 stroke-rose-400 stroke-2"
            />
            <path
              d="M24 16v18M18 28l6-6 6 6"
              className="stroke-amber-300 stroke-2 stroke-linecap-round stroke-linejoin-round"
            />
          </svg>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white mb-4 leading-tight">
          Arky’s Journey
        </h1>

        <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-lg leading-relaxed">
          Walk through the 6 sacred places that shaped Arky and Gelo’s love story—from the quiet beginnings in Makaturing to the bustling Megamall, steamy hotpot nights, and home in QC with Negra & Duke.
        </p>

        {/* Start Button */}
        <button
          data-start="true"
          onClick={onStart}
          className="group relative px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-rose-400 text-slate-950 font-bold text-lg rounded-2xl shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center gap-3 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-slate-950 text-slate-950 transition-transform group-hover:translate-x-0.5" />
          <span>Begin the Journey</span>
        </button>

        <div className="mt-4 text-xs text-slate-400">
          Press <kbd className="px-1.5 py-0.5 bg-slate-800 text-amber-300 rounded font-mono">Enter</kbd> or <kbd className="px-1.5 py-0.5 bg-slate-800 text-amber-300 rounded font-mono">Space</kbd> to begin
        </div>
      </div>

      {/* Bottom Milestone Preview & Controls Hint */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400 border-t border-white/10 pt-4">
        <div className="flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 text-amber-400" />
          <span>6 Sacred Milestones: Makaturing · SM Megamall · Gongfu · Tatalon · World Vision · QC Residence</span>
        </div>

        <div className="flex items-center gap-4 text-slate-300">
          <span>WASD / Joystick to Walk</span>
          <span>·</span>
          <span>Shift to Sprint</span>
          <span>·</span>
          <span>E to Interact</span>
        </div>
      </div>
    </div>
  );
};
