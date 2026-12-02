import React, { useEffect, useState } from 'react';
import { HelpCircle, Sparkles, CheckCircle2, AlertCircle, X, ChevronRight } from 'lucide-react';
import { InventoryItem } from '../game/types.ts';
import { MilestoneRiddle, evaluateRiddleAnswer } from '../game/riddles.ts';
import { audioManager } from '../game/audio.ts';

interface RiddleModalProps {
  riddle: MilestoneRiddle;
  rewardItem: InventoryItem;
  onSolved: () => void;
  onCancel: () => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export const RiddleModal: React.FC<RiddleModalProps> = ({
  riddle,
  rewardItem,
  onSolved,
  onCancel,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [wrongIndices, setWrongIndices] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSolved, setIsSolved] = useState(false);

  const handleSelectOption = (idx: number) => {
    if (isSolved) return;
    audioManager.unlockSync();

    const result = evaluateRiddleAnswer(riddle, idx);
    setSelectedIndex(idx);
    setFeedback(result.feedback);

    if (result.isCorrect) {
      setIsSolved(true);
      audioManager.playRiddleSuccess();
    } else {
      audioManager.playRiddleWrong();
      setWrongIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (!isSolved) {
        if (e.code === 'Digit1' || e.code === 'Numpad1') handleSelectOption(0);
        if (e.code === 'Digit2' || e.code === 'Numpad2') handleSelectOption(1);
        if (e.code === 'Digit3' || e.code === 'Numpad3') handleSelectOption(2);
        if (e.code === 'Digit4' || e.code === 'Numpad4') handleSelectOption(3);
        if (e.code === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        onSolved();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSolved, onCancel, onSolved]);

  return (
    <div
      data-testid="riddle-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75 font-sans"
    >
      <div className="w-full max-w-lg bg-slate-950/95 text-white rounded-3xl p-6 shadow-2xl border border-amber-400/35">
        {/* Header: Item at stake + Close */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-2xl shrink-0">
              {rewardItem.icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{riddle.askedBy}’s Riddle Challenge</span>
              </div>
              <h2 className="text-lg font-bold text-white truncate">
                Unlock: {rewardItem.name}
              </h2>
            </div>
          </div>

          {!isSolved && (
            <button
              type="button"
              onClick={onCancel}
              data-testid="riddle-cancel-btn"
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Answer later"
              aria-label="Close riddle"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Riddle Question */}
        <div className="mt-4 rounded-2xl bg-slate-900/95 border border-white/10 p-4">
          <p className="text-sm sm:text-base leading-relaxed text-slate-100 font-medium">
            {riddle.question}
          </p>
        </div>

        {/* 4 Answer Choices */}
        <div className="mt-4 space-y-2.5">
          {riddle.options.map((option, idx) => {
            const isCorrectChoice = isSolved && idx === riddle.correctIndex;
            const isTriedWrong = wrongIndices.includes(idx);
            const isSelected = selectedIndex === idx;

            return (
              <button
                key={idx}
                type="button"
                disabled={isSolved || isTriedWrong}
                data-testid={`riddle-option-${idx}`}
                onClick={() => handleSelectOption(idx)}
                className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-center gap-3 ${
                  isCorrectChoice
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-lg'
                    : isTriedWrong
                    ? 'bg-rose-950/35 border-rose-500/35 text-rose-300/75 opacity-70 cursor-not-allowed'
                    : isSelected
                    ? 'bg-amber-500/20 border-amber-400 text-white cursor-pointer'
                    : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 hover:border-amber-400/50 text-slate-200 cursor-pointer'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border ${
                    isCorrectChoice
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                      : isTriedWrong
                      ? 'bg-rose-900/70 text-rose-200 border-rose-500/40'
                      : 'bg-slate-800 text-amber-300 border-white/10'
                  }`}
                >
                  {OPTION_LABELS[idx]}
                </span>
                <span className="text-sm font-medium flex-1">{option}</span>
                <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
                  [{idx + 1}]
                </span>
              </button>
            );
          })}
        </div>

        {/* Inline Feedback / Hint */}
        {feedback && (
          <div
            data-testid="riddle-feedback"
            className={`mt-4 rounded-2xl px-4 py-3 border text-xs sm:text-sm flex items-start gap-2.5 ${
              isSolved
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                : 'bg-amber-500/10 border-amber-400/40 text-amber-200'
            }`}
          >
            {isSolved ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{feedback}</span>
          </div>
        )}

        {/* Footer Claim Action */}
        <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {isSolved ? 'Item unlocked!' : 'Sagutin ang riddle para makuha ang item'}
          </span>

          {isSolved && (
            <button
              type="button"
              data-testid="riddle-claim-btn"
              onClick={() => {
                audioManager.unlockSync();
                onSolved();
              }}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg hover:brightness-110 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Claim {rewardItem.icon}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
