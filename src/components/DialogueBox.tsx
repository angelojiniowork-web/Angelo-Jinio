import React, { useState, useEffect, useRef } from 'react';
import { voiceService, VoicePhase } from '../game/voiceService.ts';
import { audioManager } from '../game/audio.ts';
import {
  ChevronRight,
  RotateCcw,
  Volume2,
  VolumeX,
  Loader2,
} from 'lucide-react';

interface DialogueBoxProps {
  speaker: string;
  role?: string;
  lines: string[];
  actionPrompt?: string;
  isMuted?: boolean;
  onAudioLevelChange?: (level: number) => void;
  onComplete: () => void;
}

const WAVE_BAR_WEIGHTS = [0.42, 0.72, 0.95, 0.85, 1.0, 0.78, 0.9, 0.62, 0.82, 0.5, 0.68, 0.38];

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  speaker,
  role,
  lines,
  isMuted = false,
  onAudioLevelChange,
  onComplete,
}) => {
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [seekTrigger, setSeekTrigger] = useState(0);
  const [phase, setPhase] = useState<VoicePhase>(isMuted ? 'muted' : 'loading');
  const [audioLevel, setAudioLevel] = useState(0);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);

  const startLineRef = useRef(0);
  const forceRetryRef = useRef(false);
  const isLastLine = currentLineIndex >= lines.length - 1;

  // Stop active voice playback when audio is muted
  useEffect(() => {
    if (isMuted) {
      voiceService.stop();
      setPhase('muted');
      setAudioLevel(0);
      setRetryCountdown(null);
      onAudioLevelChange?.(0);
    }
  }, [isMuted, onAudioLevelChange]);

  // Automatic countdown retry if temporarily rate-limited
  useEffect(() => {
    if (retryCountdown === null || isMuted) return;
    if (retryCountdown <= 0) {
      setRetryCountdown(null);
      forceRetryRef.current = true;
      setSeekTrigger((c) => c + 1);
      return;
    }
    const timer = window.setTimeout(() => {
      setRetryCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [retryCountdown, isMuted]);

  // Play the full NPC conversation seamlessly in one take from startLineRef
  useEffect(() => {
    let cancelled = false;

    if (isMuted) {
      setPhase('muted');
      setAudioLevel(0);
      onAudioLevelChange?.(0);
      return;
    }

    const startFrom = startLineRef.current;
    const forceRetry = forceRetryRef.current;
    forceRetryRef.current = false;

    const run = async () => {
      await voiceService.playConversation(
        speaker,
        lines,
        startFrom,
        {
          onPhaseChange: (nextPhase, retryAfterSeconds) => {
            if (cancelled) return;
            setPhase(nextPhase);
            if (nextPhase === 'speaking' || nextPhase === 'finished') {
              setRetryCountdown(null);
            }
            if (nextPhase === 'fallback') {
              onAudioLevelChange?.(0);
              if (typeof retryAfterSeconds === 'number' && retryAfterSeconds > 0) {
                setRetryCountdown(retryAfterSeconds);
              }
            } else if (nextPhase === 'finished') {
              onAudioLevelChange?.(0);
            }
          },
          onLevel: (lvl) => {
            if (!cancelled) {
              setAudioLevel(lvl);
              onAudioLevelChange?.(lvl);
            }
          },
          onLineChange: (nextIdx) => {
            if (!cancelled) {
              setCurrentLineIndex(nextIdx);
            }
          },
        },
        { forceRetry }
      );
    };

    void run();

    return () => {
      cancelled = true;
      voiceService.stop();
      onAudioLevelChange?.(0);
    };
  }, [speaker, lines, isMuted, seekTrigger, onAudioLevelChange]);

  const handleNext = () => {
    audioManager.unlockSync();
    voiceService.stop();
    setRetryCountdown(null);
    if (!isLastLine) {
      const nextIdx = currentLineIndex + 1;
      setCurrentLineIndex(nextIdx);
      startLineRef.current = nextIdx;
      if (!isMuted && phase !== 'fallback') {
        setSeekTrigger((c) => c + 1);
      }
    } else {
      onComplete();
    }
  };

  const handleReplay = () => {
    audioManager.unlockSync();
    voiceService.stop();
    setRetryCountdown(null);
    if (!isMuted) {
      setPhase('loading');
    }
    forceRetryRef.current = true;
    startLineRef.current = 0;
    setCurrentLineIndex(0);
    setSeekTrigger((c) => c + 1);
  };

  // Keyboard shortcut Space / Enter to advance or finish
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentLineIndex, isLastLine, isMuted, phase]);

  // Speaker icon & theme color
  const getSpeakerTheme = () => {
    switch (speaker) {
      case 'Ally':
        return { color: 'text-sky-400', bar: 'bg-sky-400', border: 'border-sky-500/40', bg: 'bg-sky-500/15', icon: '👭' };
      case 'Kuya Guard':
        return { color: 'text-blue-400', bar: 'bg-blue-400', border: 'border-blue-500/40', bg: 'bg-blue-500/15', icon: '👮‍♂️' };
      case 'Front Desk Receptionist':
        return { color: 'text-rose-400', bar: 'bg-rose-400', border: 'border-rose-500/40', bg: 'bg-rose-500/15', icon: '🍲' };
      case 'Fukerat':
        return { color: 'text-amber-400', bar: 'bg-amber-400', border: 'border-amber-500/40', bg: 'bg-amber-500/15', icon: '🌟' };
      case 'Ate Lei':
        return { color: 'text-indigo-400', bar: 'bg-indigo-400', border: 'border-indigo-500/40', bg: 'bg-indigo-500/15', icon: '💼' };
      case 'Gelo':
        return { color: 'text-rose-300', bar: 'bg-rose-400', border: 'border-rose-400/60', bg: 'bg-rose-500/20', icon: '❤️' };
      default:
        return { color: 'text-amber-400', bar: 'bg-amber-400', border: 'border-amber-500/40', bg: 'bg-amber-500/15', icon: '🎙️' };
    }
  };

  const theme = getSpeakerTheme();

  const statusLabel = (() => {
    if (isMuted) return 'Audio muted';

    switch (phase) {
      case 'loading':
        return 'Preparing voice...';
      case 'speaking':
        return 'Speaking to Arky';
      case 'muted':
        return 'Audio muted';
      case 'fallback':
        return retryCountdown !== null
          ? `Retrying voice in ${retryCountdown}s...`
          : 'Voice paused — tap Replay';
      case 'finished':
        return 'Message complete';
    }
  })();

  const isSpeakingVisualizer = phase === 'speaking';

  return (
    <div className="fixed inset-x-0 bottom-6 z-30 flex justify-center px-4 pointer-events-none">
      <div className="w-full max-w-xl bg-slate-950/95 text-white rounded-3xl p-5 shadow-2xl border border-white/15 pointer-events-auto">
        {/* Top Row: Speaker Avatar + Voice Status + Line Progress */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${theme.bg} ${theme.border} border shrink-0 overflow-hidden`}
            >
              {speaker === 'Gelo' ? (
                <img
                  src="/assets/aistudio/image_324d5a4a.png"
                  alt="Gelo"
                  className="w-full h-full object-cover object-top scale-[2.3] origin-top"
                />
              ) : (
                theme.icon
              )}
            </div>
            <div className="min-w-0">
              <div className={`font-bold text-lg leading-tight truncate ${theme.color}`}>
                {speaker}
              </div>
              {role && (
                <div className="text-xs text-slate-400 font-medium truncate">
                  {role}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Step Progress Bars */}
            <div className="flex items-center gap-1" aria-label={`Voice line ${currentLineIndex + 1} of ${lines.length}`}>
              {lines.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === currentLineIndex
                      ? `w-5 ${theme.bar}`
                      : idx < currentLineIndex
                      ? 'w-2 bg-slate-400'
                      : 'w-2 bg-slate-700'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {currentLineIndex + 1}/{lines.length}
            </span>
          </div>
        </div>

        {/* Center: Live Audio Waveform Visualizer */}
        <div className="mt-4 rounded-2xl bg-slate-900/95 border border-white/10 px-4 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-300 min-w-0">
            {phase === 'loading' ? (
              <Loader2 className={`w-4 h-4 animate-spin shrink-0 ${theme.color}`} />
            ) : isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Volume2 className={`w-4 h-4 shrink-0 ${theme.color}`} />
            )}
            <span className="truncate">{statusLabel}</span>
          </div>

          {/* Real-time audio-reactive equalizer bars */}
          <div className="flex items-center justify-end gap-1 h-8 shrink-0" aria-hidden="true">
            {WAVE_BAR_WEIGHTS.map((weight, i) => {
              const activeHeight = isSpeakingVisualizer
                ? Math.max(20, Math.min(100, Math.round((0.18 + audioLevel * weight * 0.95) * 100)))
                : phase === 'loading'
                ? 26
                : 16;
              return (
                <div
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-75 ${
                    isSpeakingVisualizer ? theme.bar : 'bg-slate-700'
                  }`}
                  style={{ height: `${activeHeight}%` }}
                />
              );
            })}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="mt-4 pt-3 flex items-center justify-between gap-2.5 border-t border-white/10">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleReplay();
            }}
            disabled={isMuted}
            data-testid="replay-voice-btn"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            aria-label="Replay voice line"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className={`px-5 py-2 rounded-xl font-semibold text-sm flex items-center gap-2 transition-all shadow-lg cursor-pointer ${
              isLastLine && (phase === 'finished' || phase === 'muted' || phase === 'fallback')
                ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 hover:brightness-110'
                : 'bg-white text-slate-950 hover:bg-slate-200'
            }`}
          >
            <span>{isLastLine ? 'Finish' : 'Next'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
