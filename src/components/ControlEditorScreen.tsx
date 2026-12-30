import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  Move,
  Pause,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import { CONTROL_ORDER } from '../game/data';
import { cloneDefaultLayout } from '../game/storage';
import type { ControlId, ControlLayoutItem } from '../game/types';

interface ControlEditorScreenProps {
  layout: Record<ControlId, ControlLayoutItem>;
  onSaveLayout: (next: Record<ControlId, ControlLayoutItem>) => void;
  onContinue: () => void;
  onBack: () => void;
}

export const ControlEditorScreen: React.FC<ControlEditorScreenProps> = ({
  layout,
  onSaveLayout,
  onContinue,
  onBack,
}) => {
  const arenaRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Record<ControlId, ControlLayoutItem>>(() => {
    const copy = {} as Record<ControlId, ControlLayoutItem>;
    CONTROL_ORDER.forEach((id) => {
      copy[id] = { ...layout[id] };
    });
    return copy;
  });
  const [selectedId, setSelectedId] = useState<ControlId>('punch');
  const [testMode, setTestMode] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [testPressed, setTestPressed] = useState<ControlId | null>(null);
  const [testJoyOffset, setTestJoyOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragInfoRef = useRef<{ id: ControlId; pointerId: number } | null>(null);

  const selected = draft[selectedId];

  const notify = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 1400);
  };

  const clampToSafeBounds = (id: ControlId, x: number, y: number): { x: number; y: number } => {
    const isTopPause = id === 'pause';
    const minY = isTopPause ? 9 : 18;
    const maxY = isTopPause ? 45 : 92;
    const minX = id === 'joystick' ? 8 : 5;
    const maxX = id === 'joystick' ? 92 : 96;
    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    };
  };

  const handlePointerDown = (id: ControlId, e: React.PointerEvent) => {
    e.stopPropagation();
    setSelectedId(id);
    if (testMode) {
      setTestPressed(id);
      return;
    }
    dragInfoRef.current = { id, pointerId: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (id: ControlId, e: React.PointerEvent) => {
    if (testMode) {
      if (id === 'joystick' && testPressed === 'joystick') {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = Math.max(-24, Math.min(24, e.clientX - cx));
        const dy = Math.max(-24, Math.min(24, e.clientY - cy));
        setTestJoyOffset({ x: dx, y: dy });
      }
      return;
    }
    if (!dragInfoRef.current || dragInfoRef.current.id !== id || !arenaRef.current) return;
    const rect = arenaRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const clamped = clampToSafeBounds(id, px, py);
    setDraft((prev) => ({
      ...prev,
      [id]: { ...prev[id], x: Math.round(clamped.x * 10) / 10, y: Math.round(clamped.y * 10) / 10 },
    }));
  };

  const handlePointerUp = () => {
    dragInfoRef.current = null;
    setTestPressed(null);
    setTestJoyOffset({ x: 0, y: 0 });
  };

  const renderControlGlyph = (id: ControlId) => {
    switch (id) {
      case 'joystick':
        return <Move className="h-5 w-5" />;
      case 'punch':
        return <Zap className="h-5 w-5" />;
      case 'kick':
        return <Wind className="h-5 w-5" />;
      case 'heavy':
        return <Sparkles className="h-5 w-5" />;
      case 'block':
        return <Shield className="h-4 w-4" />;
      case 'dodge':
        return <Wind className="h-4 w-4" />;
      case 'jump':
        return <ArrowUp className="h-4 w-4" />;
      case 'skill':
        return <Sparkles className="h-5 w-5" />;
      case 'pause':
        return <Pause className="h-4 w-4" />;
    }
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-[#050914]/55">
      {/* Compact Header */}
      <header className="relative z-20 flex items-center justify-between px-4 py-2 bg-[#050914]/94 border-b border-[#D4A037]/25">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to power selection"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4A037]/30 bg-[#0B1325] text-[#F4EFE6]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 text-center">
          <h1 className="font-display text-sm md:text-base font-bold tracking-[0.12em] text-[#F3C860]">
            CUSTOMIZE YOUR CONTROLS
          </h1>
          <span className="hidden md:inline text-xs text-[#94A3B8]">
            Drag buttons anywhere · Size & opacity below
          </span>
        </div>

        <button
          type="button"
          onClick={() => setTestMode((v) => !v)}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase whitespace-nowrap ${
            testMode
              ? 'border-[#34D399] bg-[#0B2D26] text-[#6EE7B7]'
              : 'border-[#D4A037]/45 bg-[#0B1325] text-[#F3C860]'
          }`}
        >
          {testMode ? 'Edit Mode' : 'Test Controls'}
        </button>
      </header>

      {/* Wide Landscape HUD Editor Area */}
      <div ref={arenaRef} className="relative flex-1 overflow-hidden">
        {/* Protected top health bar safe zone */}
        <div className="pointer-events-none absolute inset-x-4 top-2 h-[12%] rounded-xl border border-dashed border-[#D4A037]/35 bg-[#050914]/55 flex items-center justify-between px-4">
          <div className="h-2.5 w-[38%] rounded-full bg-white/15" />
          <span className="font-mono-num text-[10px] text-[#F3C860]/85">HUD SAFE ZONE</span>
          <div className="h-2.5 w-[38%] rounded-full bg-white/15" />
        </div>

        {!testMode && (
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/10" />
        )}

        {savedToast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 rounded-lg border border-[#F3C860]/60 bg-[#0B1325]/96 px-3 py-1 text-xs font-semibold text-[#F3C860] anim-pop whitespace-nowrap">
            {savedToast}
          </div>
        )}

        {CONTROL_ORDER.map((id) => {
          const item = draft[id];
          const isSelected = id === selectedId && !testMode;
          const isPressed = testMode && testPressed === id;
          const basePx = id === 'joystick' ? 96 : id === 'punch' || id === 'skill' ? 58 : id === 'pause' ? 40 : 48;

          return (
            <button
              key={id}
              type="button"
              onPointerDown={(e) => handlePointerDown(id, e)}
              onPointerMove={(e) => handlePointerMove(id, e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                left: `${item.x}%`,
                top: `${item.y}%`,
                width: `${basePx}px`,
                height: `${basePx}px`,
                opacity: item.opacity,
                transform: `translate(-50%, -50%) scale(${item.scale * (isPressed ? 0.92 : 1)})`,
                touchAction: 'none',
              }}
              className={`absolute flex flex-col items-center justify-center rounded-full border-2 transition-colors ${
                id === 'skill'
                  ? 'border-[#F3C860] bg-[#2D1F08]/92 text-[#F3C860]'
                  : id === 'joystick'
                    ? 'border-[#CBD5E1]/65 bg-[#0B1325]/76 text-[#E2E8F0]'
                    : 'border-[#D4A037]/72 bg-[#0E1930]/88 text-[#F4EFE6]'
              } ${isSelected ? 'ring-2 ring-[#F3C860] ring-offset-2 ring-offset-[#050914]' : ''} ${
                isPressed ? 'bg-[#D4A037] text-[#050914]' : ''
              } ${testMode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
            >
              {id === 'joystick' ? (
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#F3C860]/75 bg-[#D4A037]/30"
                  style={{ transform: `translate(${testJoyOffset.x}px, ${testJoyOffset.y}px)` }}
                >
                  <Move className="h-4 w-4 text-[#F3C860]" />
                </div>
              ) : (
                <>
                  {renderControlGlyph(id)}
                  {id !== 'pause' && (
                    <span className="mt-0.5 text-[7.5px] font-bold tracking-wider leading-none">
                      {item.label}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Sleek Single-Bar Bottom Inspector */}
      <section className="relative z-20 flex flex-wrap items-center justify-between gap-3 bg-[#050914]/96 border-t border-[#D4A037]/25 px-4 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-athletic text-sm font-bold tracking-wider text-[#F3C860] uppercase whitespace-nowrap">
            {selected.label}
          </span>
          <span className="hidden sm:inline font-mono-num text-[10px] text-[#94A3B8]">
            X {Math.round(selected.x)}% · Y {Math.round(selected.y)}%
          </span>
        </div>

        <div className="flex items-center gap-4 flex-1 max-w-[380px]">
          <div className="flex-1 flex items-center gap-2">
            <span className="text-[10px] text-[#CBD5E1]">Size</span>
            <input
              type="range"
              min={0.65}
              max={1.45}
              step={0.05}
              value={selected.scale}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraft((prev) => ({ ...prev, [selectedId]: { ...prev[selectedId], scale: v } }));
              }}
              className="gold-slider flex-1"
            />
            <span className="font-mono-num text-[10px] text-[#F3C860] w-8 text-right">
              {Math.round(selected.scale * 100)}%
            </span>
          </div>

          <div className="flex-1 flex items-center gap-2">
            <span className="text-[10px] text-[#CBD5E1]">Alpha</span>
            <input
              type="range"
              min={0.3}
              max={1}
              step={0.05}
              value={selected.opacity}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraft((prev) => ({ ...prev, [selectedId]: { ...prev[selectedId], opacity: v } }));
              }}
              className="gold-slider flex-1"
            />
            <span className="font-mono-num text-[10px] text-[#F3C860] w-8 text-right">
              {Math.round(selected.opacity * 100)}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDraft(cloneDefaultLayout());
              notify('Default layout restored');
            }}
            className="rounded-lg border border-white/15 bg-[#0F1B33] px-2.5 py-1.5 text-[10px] font-bold text-[#CBD5E1] uppercase hover:border-[#D4A037]/50"
          >
            Default
          </button>
          <button
            type="button"
            onClick={() => {
              const def = cloneDefaultLayout();
              setDraft(def);
              onSaveLayout(def);
              notify('Layout reset');
            }}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0F1B33] px-2.5 py-1.5 text-[10px] font-bold text-[#CBD5E1] uppercase hover:border-red-400/50"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveLayout(draft);
              notify('Layout saved');
            }}
            className="flex items-center gap-1 rounded-lg border border-[#D4A037]/50 bg-[#17284A] px-2.5 py-1.5 text-[10px] font-bold text-[#F3C860] uppercase"
          >
            <Save className="h-3 w-3" />
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveLayout(draft);
              onContinue();
            }}
            className="gold-btn flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-extrabold uppercase"
          >
            Continue
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
};
