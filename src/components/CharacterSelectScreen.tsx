import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  RotateCw,
  Settings,
  Sparkles,
  Swords,
} from 'lucide-react';
import { FIGHTERS } from '../game/data';
import type { FighterId, FighterProfile } from '../game/types';
import { FighterPortrait } from './FighterPortrait';

interface CharacterSelectScreenProps {
  selectedFighterId: FighterId;
  fighterConfirmed: boolean;
  coins: number;
  hasTournamentProgress: boolean;
  tournamentStageLabel: string;
  onSelectFighter: (id: FighterId) => void;
  onConfirmFighter: () => void;
  onContinueToPowers: () => void;
  onResumeTournament: () => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onTriggerPose: () => void;
  cameraAngle: 'front' | 'threeQuarter' | 'side' | 'back';
  onChangeCameraAngle: (angle: 'front' | 'threeQuarter' | 'side' | 'back') => void;
}

export const CharacterSelectScreen: React.FC<CharacterSelectScreenProps> = ({
  selectedFighterId,
  fighterConfirmed,
  coins,
  hasTournamentProgress,
  tournamentStageLabel,
  onSelectFighter,
  onConfirmFighter,
  onContinueToPowers,
  onResumeTournament,
  onBack,
  onOpenSettings,
  onTriggerPose,
  cameraAngle,
  onChangeCameraAngle,
}) => {
  const fighter: FighterProfile = FIGHTERS.find((f) => f.id === selectedFighterId) ?? FIGHTERS[0];
  const [confirmFlash, setConfirmFlash] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const idx = FIGHTERS.findIndex((f) => f.id === selectedFighterId);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        onSelectFighter(FIGHTERS[(idx + 1) % FIGHTERS.length].id);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        onSelectFighter(FIGHTERS[(idx - 1 + FIGHTERS.length) % FIGHTERS.length].id);
      } else if (e.key === 'p' || e.key === 'P') {
        onTriggerPose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedFighterId, onSelectFighter, onTriggerPose]);

  const handleConfirm = () => {
    onConfirmFighter();
    setConfirmFlash(true);
    window.setTimeout(() => setConfirmFlash(false), 900);
  };

  const angles: { key: 'front' | 'threeQuarter' | 'side' | 'back'; label: string }[] = [
    { key: 'front', label: 'Front' },
    { key: 'threeQuarter', label: '3/4' },
    { key: 'side', label: 'Side' },
    { key: 'back', label: 'Back' },
  ];

  const cycleFighter = (dir: 1 | -1) => {
    const idx = FIGHTERS.findIndex((f) => f.id === selectedFighterId);
    onSelectFighter(FIGHTERS[(idx + dir + FIGHTERS.length) % FIGHTERS.length].id);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between">
      {/* Edge scrims for high legibility while keeping the central 3D fighter unobstructed */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#050914]/90 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-72 bg-gradient-to-r from-[#050914]/88 via-[#050914]/45 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-80 bg-gradient-to-l from-[#050914]/90 via-[#050914]/50 to-transparent" />

      {/* Top Bar */}
      <header className="pointer-events-auto relative z-10 flex items-center justify-between px-4 md:px-6 pt-3 pb-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to loading screen"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A037]/35 bg-[#0B1325]/92 text-[#F4EFE6] hover:border-[#F3C860]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-display text-xl font-bold tracking-[0.16em] text-[#F3C860] whitespace-nowrap">
            BAHUBAL
          </span>
        </div>

        {/* Center angle pills */}
        <div className="hidden sm:flex items-center gap-1 rounded-xl border border-white/12 bg-[#0B1325]/88 p-1">
          {angles.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => onChangeCameraAngle(a.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                cameraAngle === a.key
                  ? 'bg-[#D4A037] text-[#080C15]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              {a.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onTriggerPose}
            className="ml-1 flex items-center gap-1 rounded-lg border border-[#D4A037]/40 bg-[#122140] px-2.5 py-1 text-[11px] font-semibold text-[#F3C860] hover:border-[#F3C860]"
          >
            <Swords className="h-3.5 w-3.5" />
            Pose
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#D4A037]/30 bg-[#0B1325]/92 px-3 py-1.5">
            <Coins className="h-3.5 w-3.5 text-[#F3C860]" />
            <span className="font-mono-num text-xs font-bold text-[#F4EFE6]">
              {coins.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Sound settings"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A037]/35 bg-[#0B1325]/92 text-[#F4EFE6] hover:border-[#F3C860]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* 3-column Landscape Lobby */}
      <div className="relative z-10 flex-1 min-h-0 flex items-stretch justify-between px-4 md:px-6 pb-3 gap-4">
        {/* LEFT: Compact scrollable 2-column fighter roster */}
        <aside className="pointer-events-auto w-[195px] md:w-[230px] flex flex-col min-h-0">
          <div className="text-[10px] font-mono-num tracking-[0.2em] text-[#F3C860] uppercase mb-1.5 px-0.5">
            Fighters ({FIGHTERS.length})
          </div>
          <div className="no-scrollbar flex-1 overflow-y-auto grid grid-cols-2 gap-1.5 pr-1 content-start">
            {FIGHTERS.map((f) => {
              const active = f.id === selectedFighterId;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFighter(f.id)}
                  className={`relative rounded-xl overflow-hidden border transition-all text-left bg-[#0E1930]/92 ${
                    active
                      ? 'border-[#F3C860] shadow-[0_0_16px_rgba(243,200,96,0.42)]'
                      : 'border-white/12 opacity-80 hover:opacity-100 hover:border-white/30'
                  }`}
                >
                  <div className="aspect-[10/9] w-full">
                    <FighterPortrait fighter={f} />
                  </div>
                  <div className="px-1.5 py-1 bg-[#080F1E]">
                    <div className="font-athletic text-xs font-bold leading-none text-[#F4EFE6] truncate uppercase">
                      {f.name}
                    </div>
                    <div className="text-[8.5px] leading-tight text-[#9FB0C9] truncate mt-0.5">
                      {f.style}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER: Open 3D Fighter Stage + drag hint + side chevrons */}
        <div className="flex-1 flex flex-col justify-end items-center pb-1">
          <div className="flex w-full max-w-[340px] items-center justify-between mb-auto mt-auto">
            <button
              type="button"
              onClick={() => cycleFighter(-1)}
              aria-label="Previous fighter"
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A037]/35 bg-[#0B1325]/72 text-[#F4EFE6] hover:border-[#F3C860]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => cycleFighter(1)}
              aria-label="Next fighter"
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A037]/35 bg-[#0B1325]/72 text-[#F4EFE6] hover:border-[#F3C860]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-[#050914]/65 px-3 py-1 text-[10px] text-[#CBD5E1]/85">
            <RotateCw className="h-3 w-3" />
            <span>Drag fighter to rotate</span>
          </div>
        </div>

        {/* RIGHT: Fighter Info Panel + SELECT & Continue CTA */}
        <aside className="pointer-events-auto w-[235px] md:w-[285px] flex flex-col justify-between gap-2.5">
          <div className="rounded-2xl border border-[#D4A037]/32 bg-[#0B1325]/92 p-3.5 md:p-4">
            <div className="text-[10px] font-mono-num text-[#94A3B8]">{fighter.origin}</div>
            <h2 className="mt-0.5 font-athletic text-3xl md:text-4xl font-extrabold leading-none tracking-wide text-[#F8F1E1] uppercase">
              {fighter.name}
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-[#F3C860]">
              <span>{fighter.style}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="flex items-center gap-1 text-[11px] font-medium text-[#E2E8F0]">
                <Sparkles className="h-3 w-3 text-[#F3C860]" />
                {fighter.specialPreview}
              </span>
            </div>

            <p className="mt-2.5 text-[11px] md:text-xs leading-relaxed text-[#CBD5E1]/90">
              {fighter.bio}
            </p>

            {/* Stat bars */}
            <div className="mt-3.5 space-y-2">
              {[
                { label: 'Strength', value: fighter.strength, color: '#E07A3A' },
                { label: 'Speed', value: fighter.speed, color: '#38BDF8' },
                { label: 'Defence', value: fighter.defence, color: '#D4A037' },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#9FB0C9]">{stat.label}</span>
                    <span className="font-mono-num font-bold text-[#F4EFE6]">{stat.value}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-250 ease-out"
                      style={{ width: `${stat.value}%`, backgroundColor: stat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleConfirm}
              className={`gold-btn w-full rounded-xl py-2.5 md:py-3 px-4 flex items-center justify-center gap-2 font-athletic text-xl font-extrabold tracking-widest uppercase ${
                confirmFlash ? 'anim-pop' : ''
              }`}
            >
              {fighterConfirmed ? <Check className="h-5 w-5 stroke-[3]" /> : null}
              {fighterConfirmed ? `${fighter.name} Selected` : 'Select'}
            </button>

            {fighterConfirmed && (
              <button
                type="button"
                onClick={onContinueToPowers}
                className="w-full rounded-xl border border-[#F3C860]/70 bg-[#122140]/95 py-2.5 px-4 flex items-center justify-center gap-2 font-athletic text-lg font-bold tracking-wider text-[#F3C860] uppercase hover:bg-[#1B2F57]"
              >
                Choose Power
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {hasTournamentProgress && (
              <button
                type="button"
                onClick={onResumeTournament}
                className="w-full rounded-xl border border-[#D4A037]/30 bg-[#0B1325]/92 py-1.5 px-3 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#F3C860] hover:border-[#F3C860]/55"
              >
                Resume · {tournamentStageLabel}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
