import React, { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, Play, Settings } from 'lucide-react';
import { POWERS, POWER_MAP } from '../game/data';
import type { PowerId } from '../game/types';
import { PowerIcon } from './PowerIcon';

interface PowerSelectScreenProps {
  selectedPowerId: PowerId;
  powerEquipped: boolean;
  onSelectPower: (id: PowerId) => void;
  onEquipPower: (id: PowerId) => void;
  onPreviewPower: () => void;
  onContinue: () => void;
  onBack: () => void;
  onOpenSettings: () => void;
}

export const PowerSelectScreen: React.FC<PowerSelectScreenProps> = ({
  selectedPowerId,
  powerEquipped,
  onSelectPower,
  onEquipPower,
  onPreviewPower,
  onContinue,
  onBack,
  onOpenSettings,
}) => {
  const [equippedFlash, setEquippedFlash] = useState(false);
  const power = POWER_MAP[selectedPowerId];

  const handleEquip = () => {
    onEquipPower(selectedPowerId);
    onPreviewPower();
    setEquippedFlash(true);
    window.setTimeout(() => setEquippedFlash(false), 600);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#050914]/90 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[56%] bg-gradient-to-l from-[#050914]/96 via-[#070E1F]/88 to-transparent" />

      {/* Header */}
      <header className="pointer-events-auto relative z-10 flex items-center justify-between px-4 md:px-6 pt-3 pb-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to character selection"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A037]/35 bg-[#0B1325]/92 text-[#F4EFE6] hover:border-[#F3C860]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="text-center">
          <h1 className="font-display text-lg md:text-xl font-bold tracking-[0.14em] text-[#F3C860] leading-none">
            CHOOSE YOUR POWER
          </h1>
          <p className="mt-1 text-[10px] md:text-xs text-[#CBD5E1]">
            Select one special ability before entering the battle.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Sound settings"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A037]/35 bg-[#0B1325]/92 text-[#F4EFE6] hover:border-[#F3C860]"
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      {/* Landscape Split: Left open 3D VFX Preview, Right 10-Power Picker */}
      <div className="relative z-10 flex-1 min-h-0 flex items-stretch justify-between px-4 md:px-6 pb-3 gap-4">
        {/* Left: Open 3D fighter + VFX window */}
        <div className="flex-1 flex flex-col justify-end items-center pb-2">
          <button
            type="button"
            onClick={onPreviewPower}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#D4A037]/55 bg-[#0B1325]/86 px-4 py-1.5 text-xs font-semibold text-[#F3C860] hover:border-[#F3C860]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Replay 3D Preview
          </button>
        </div>

        {/* Right: Selected Power Detail + 10 Cards + Equip/Continue */}
        <section className="pointer-events-auto w-[360px] md:w-[440px] flex flex-col justify-between min-h-0 gap-2">
          <div
            className="rounded-2xl border bg-[#0B1325]/94 p-3 transition-colors"
            style={{ borderColor: `${power.accentHex}75` }}
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: `${power.accentHex}22`,
                  borderColor: `${power.accentHex}85`,
                  color: power.glowHex,
                }}
              >
                <PowerIcon id={power.id} className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-athletic text-2xl font-extrabold uppercase tracking-wide text-[#F8F1E1] leading-none">
                    {power.name}
                  </h2>
                  <span className="font-mono-num text-xs font-bold" style={{ color: power.glowHex }}>
                    {power.effectLabel}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#CBD5E1]">{power.detailDesc}</p>
                <div className="mt-1 flex items-center gap-2 text-[10px] text-[#94A3B8] font-mono-num">
                  <span>Cooldown {power.cooldownSec}s</span>
                  <span aria-hidden="true">·</span>
                  <span>{powerEquipped ? 'Equipped' : 'Tap Equip to activate'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar grid grid-cols-2 gap-1.5 content-start pr-0.5">
            {POWERS.map((p) => {
              const isSelected = p.id === selectedPowerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPower(p.id)}
                  className={`relative flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                    isSelected
                      ? 'bg-[#152340] shadow-[0_0_14px_rgba(243,200,96,0.28)]'
                      : 'border-white/12 bg-[#0B1325]/90 hover:border-white/25'
                  }`}
                  style={isSelected ? { borderColor: p.accentHex } : undefined}
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      backgroundColor: `${p.accentHex}1F`,
                      borderColor: `${p.accentHex}55`,
                      color: p.glowHex,
                    }}
                  >
                    <PowerIcon id={p.id} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-athletic text-sm font-bold leading-none text-[#F4EFE6] truncate uppercase">
                      {p.name}
                    </div>
                    <div className="mt-0.5 text-[9.5px] leading-tight text-[#9FB0C9] truncate">
                      {p.effectLabel} · {p.cooldownSec}s
                    </div>
                  </div>
                  {isSelected && powerEquipped && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#F3C860]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEquip}
              className={`gold-btn flex-1 rounded-xl py-2.5 px-4 flex items-center justify-center gap-1.5 font-athletic text-lg font-extrabold tracking-widest uppercase ${
                equippedFlash ? 'anim-pop' : ''
              }`}
            >
              {powerEquipped ? <Check className="h-4 w-4 stroke-[3]" /> : null}
              {powerEquipped ? 'Equipped' : 'Equip'}
            </button>

            <button
              type="button"
              onClick={onContinue}
              className="rounded-xl border border-[#F3C860]/65 bg-[#122140] py-2.5 px-5 flex items-center gap-1.5 font-athletic text-base font-bold tracking-wider text-[#F3C860] uppercase whitespace-nowrap hover:bg-[#1B2F57]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
