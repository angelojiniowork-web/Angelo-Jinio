import React, { useRef, useState } from 'react';
import { computeAnalogStickVector } from '../game/movementMath.ts';

interface VirtualJoystickProps {
  onMove: (vector: { x: number; y: number }) => void;
  onSprintToggle: (sprint: boolean) => void;
  onInteract: () => void;
  interactionPrompt: string | null;
  isSprinting: boolean;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onMove,
  onSprintToggle,
  onInteract,
  interactionPrompt,
  isSprinting,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [activePointerId, setActivePointerId] = useState<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  const maxRadius = 42;

  const updateKnob = (clientX: number, clientY: number) => {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const { x, y, knobX, knobY } = computeAnalogStickVector(dx, dy, maxRadius);

    setKnobPos({ x: knobX, y: knobY });
    onMove({ x, y });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (activePointerId !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActivePointerId(e.pointerId);
    updateKnob(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerId) return;
    e.stopPropagation();
    updateKnob(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setActivePointerId(null);
    setKnobPos({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  };

  const isDragging = activePointerId !== null;

  return (
    <div className="fixed inset-x-0 bottom-5 md:bottom-24 px-5 md:px-6 pointer-events-none z-30 flex items-end justify-between">
      {/* Circular 360-Degree Analog Joystick (supports mouse drag, trackpad, and touch) */}
      <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
        <div
          ref={baseRef}
          data-testid="virtual-joystick"
          role="application"
          aria-label="Circular movement joystick"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onMouseDown={(e) => e.stopPropagation()}
          className={`w-28 h-28 rounded-full bg-slate-950/80 border-2 pointer-events-auto flex items-center justify-center relative touch-none select-none shadow-2xl cursor-grab active:cursor-grabbing transition-colors ${
            isDragging ? 'border-amber-400/80' : 'border-white/25'
          }`}
        >
          {/* Inner directional guide ring */}
          <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none" />
          {/* Cardinal orientation ticks */}
          <span className="absolute top-1.5 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-white/35 pointer-events-none" />
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-white/35 pointer-events-none" />
          <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-white/35 pointer-events-none" />
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-white/35 pointer-events-none" />

          {/* Movable Circular Thumb Knob */}
          <div
            data-testid="joystick-knob"
            className={`absolute w-12 h-12 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shadow-xl border border-amber-200/80 pointer-events-none ${
              isDragging ? '' : 'transition-transform duration-150 ease-out'
            }`}
            style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
          >
            <div className="w-4 h-4 rounded-full bg-slate-950/25" />
          </div>
        </div>
      </div>

      {/* Action Buttons Column (Sprint + Interact) */}
      <div className="flex flex-col gap-3 pointer-events-auto items-end">
        <button
          type="button"
          onClick={() => onSprintToggle(!isSprinting)}
          onMouseDown={(e) => e.stopPropagation()}
          aria-pressed={isSprinting}
          aria-label="Toggle Sprint"
          className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-xs shadow-xl border transition-all cursor-pointer ${
            isSprinting
              ? 'bg-amber-400 text-slate-950 border-amber-300 scale-105'
              : 'bg-slate-900/90 text-white border-white/20 hover:bg-slate-800'
          }`}
        >
          RUN
        </button>

        {interactionPrompt && (
          <button
            type="button"
            onClick={onInteract}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label="Interact"
            className="w-16 h-16 rounded-full bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 flex flex-col items-center justify-center font-bold text-xs shadow-2xl border border-white/30 cursor-pointer hover:brightness-105"
          >
            <span className="text-sm leading-none">E</span>
            <span className="text-[10px] uppercase font-semibold mt-0.5">ACT</span>
          </button>
        )}
      </div>
    </div>
  );
};
