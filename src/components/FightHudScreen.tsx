import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Home,
  Move,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ARENAS,
  CONTROL_ORDER,
  FIGHTER_MAP,
  POWER_MAP,
  SKILL_COOLDOWN_SEC,
  normalizeKeyToken,
} from '../game/data';
import type { CombatInput } from '../game/combatLogic';
import type {
  CombatHudSnapshot,
  ControlId,
  ControlLayoutItem,
  FightPhase,
  FighterId,
  KeyBindings,
  MatchStats,
  PowerId,
  TournamentState,
} from '../game/types';
import { FighterPortrait } from './FighterPortrait';
import { PowerIcon } from './PowerIcon';

interface FightHudScreenProps {
  playerId: FighterId;
  opponentId: FighterId;
  powerId: PowerId;
  stageIndex: number;
  fightPhase: FightPhase;
  hud: CombatHudSnapshot;
  matchStats: MatchStats | null;
  tournament: TournamentState;
  controlLayout: Record<ControlId, ControlLayoutItem>;
  keyBindings: KeyBindings;
  calloutText: string;
  calloutSeq: number;
  combatInputRef: React.MutableRefObject<CombatInput>;
  onStartFight: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestartFight: () => void;
  onNextOpponent: () => void;
  onOpenControls: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
  onRestartTournament: () => void;
}

export const FightHudScreen: React.FC<FightHudScreenProps> = ({
  playerId,
  opponentId,
  powerId,
  stageIndex,
  fightPhase,
  hud,
  matchStats,
  tournament,
  controlLayout,
  keyBindings,
  calloutText,
  calloutSeq,
  combatInputRef,
  onStartFight,
  onPause,
  onResume,
  onRestartFight,
  onNextOpponent,
  onOpenControls,
  onOpenSettings,
  onExitToMenu,
  onRestartTournament,
}) => {
  const player = FIGHTER_MAP[playerId];
  const opponent = FIGHTER_MAP[opponentId];
  const power = POWER_MAP[powerId];
  const arena = ARENAS[Math.max(0, Math.min(8, stageIndex))];
  const nextOppId = stageIndex < 8 ? tournament.opponentOrder[stageIndex + 1] : null;
  const nextOpp = nextOppId ? FIGHTER_MAP[nextOppId] : null;
  const nextArena = stageIndex < 8 ? ARENAS[stageIndex + 1] : null;

  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyTouchRef = useRef<{ active: boolean; cx: number; cy: number; pointerId: number }>({
    active: false,
    cx: 0,
    cy: 0,
    pointerId: -1,
  });
  const heldKeysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const [visibleCallout, setVisibleCallout] = useState<string>('');

  useEffect(() => {
    if (!calloutText) return;
    setVisibleCallout(calloutText);
    const t = window.setTimeout(() => setVisibleCallout(''), 1100);
    return () => window.clearTimeout(t);
  }, [calloutText, calloutSeq]);

  // Keyboard combat controls wired directly to Part 02 saved bindings
  useEffect(() => {
    const syncMove = () => {
      const { left, right } = heldKeysRef.current;
      combatInputRef.current.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const token = normalizeKeyToken(e);

      if (token === keyBindings.pause) {
        if (fightPhase === 'active') onPause();
        else if (fightPhase === 'paused') onResume();
        return;
      }

      if (fightPhase !== 'active') return;

      if (token === keyBindings.moveLeft) {
        heldKeysRef.current.left = true;
        syncMove();
      } else if (token === keyBindings.moveRight) {
        heldKeysRef.current.right = true;
        syncMove();
      } else if (token === keyBindings.punch) {
        combatInputRef.current.punch = true;
      } else if (token === keyBindings.kick) {
        combatInputRef.current.kick = true;
      } else if (token === keyBindings.heavy) {
        combatInputRef.current.heavy = true;
      } else if (token === keyBindings.block) {
        combatInputRef.current.block = true;
      } else if (token === keyBindings.dodge) {
        combatInputRef.current.dodge = true;
      } else if (token === keyBindings.jump) {
        e.preventDefault();
        combatInputRef.current.jump = true;
      } else if (token === keyBindings.skill) {
        combatInputRef.current.skill = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const token = normalizeKeyToken(e);
      if (token === keyBindings.moveLeft) {
        heldKeysRef.current.left = false;
        syncMove();
      } else if (token === keyBindings.moveRight) {
        heldKeysRef.current.right = false;
        syncMove();
      } else if (token === keyBindings.block) {
        combatInputRef.current.block = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fightPhase, keyBindings, combatInputRef, onPause, onResume]);

  // Multi-touch joystick handlers
  const onJoyDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    joyTouchRef.current = {
      active: true,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      pointerId: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onJoyMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!joyTouchRef.current.active || joyTouchRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - joyTouchRef.current.cx;
    const maxR = 30;
    const clampedX = Math.max(-maxR, Math.min(maxR, dx));
    setJoyKnob({ x: clampedX, y: 0 });
    combatInputRef.current.moveX = clampedX / maxR;
  };

  const onJoyUp = () => {
    joyTouchRef.current.active = false;
    setJoyKnob({ x: 0, y: 0 });
    combatInputRef.current.moveX = 0;
  };

  const triggerAction = (id: ControlId, down: boolean) => {
    if (id === 'pause' && down) {
      onPause();
      return;
    }
    if (fightPhase !== 'active') return;
    const inp = combatInputRef.current;
    if (id === 'punch' && down) inp.punch = true;
    else if (id === 'kick' && down) inp.kick = true;
    else if (id === 'heavy' && down) inp.heavy = true;
    else if (id === 'block') inp.block = down;
    else if (id === 'dodge' && down) inp.dodge = true;
    else if (id === 'jump' && down) inp.jump = true;
    else if (id === 'skill' && down && hud.playerSkillCooldown <= 0) inp.skill = true;
  };

  const stageText = `FIGHT ${String(stageIndex + 1).padStart(2, '0')} / 09`;
  const skillOnCd = hud.playerSkillCooldown > 0.05;
  const cdRatio = Math.max(0, Math.min(1, hud.playerSkillCooldown / SKILL_COOLDOWN_SEC));
  const ringCircumference = 2 * Math.PI * 26;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col">
      {/* Top Health Bars & Timer */}
      <header className="relative z-20 px-4 md:px-8 pt-2.5 pb-1 bg-gradient-to-b from-[#050914]/90 via-[#050914]/45 to-transparent">
        <div className="mx-auto max-w-[980px]">
          <div className="flex items-center justify-between text-[10px] md:text-xs font-mono-num text-[#F3C860] mb-1 px-0.5">
            <span>{stageText}</span>
            <span className="truncate max-w-[280px] text-[#E2E8F0] font-sans font-medium">
              {arena.name} · {arena.location}
            </span>
            <span className="w-20 text-right opacity-0" aria-hidden="true">.</span>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 md:gap-4">
            {/* Player Health */}
            <div>
              <div className="flex items-baseline justify-between mb-0.5">
                <span className="font-athletic text-base md:text-lg font-extrabold text-[#F8F1E1] uppercase leading-none truncate">
                  {player.name}
                </span>
                <span className="font-mono-num text-xs font-bold text-[#F3C860]">
                  {Math.round(hud.playerHp)}%
                </span>
              </div>
              <div className="relative h-3.5 w-full overflow-hidden rounded-sm bg-[#0F182C] border border-[#D4A037]/55">
                <div
                  className="absolute inset-y-0 left-0 bg-[#F3C860]/75 transition-[width] duration-200"
                  style={{ width: `${hud.playerHpTrail}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#22C55E] to-[#86EFAC]"
                  style={{ width: `${hud.playerHp}%` }}
                />
              </div>
              <div className="mt-0.5 h-3.5 text-[10px] font-bold text-[#F3C860] truncate">
                {hud.playerFrozen ? 'FROZEN' : hud.playerActiveBuff ?? ''}
              </div>
            </div>

            {/* 99s Timer */}
            <div className="flex h-12 w-12 md:h-13 md:w-13 items-center justify-center rounded-xl border border-[#D4A037]/70 bg-[#080F1E]">
              <span className={`font-mono-num text-2xl font-extrabold leading-none ${hud.timer <= 15 ? 'text-red-400' : 'text-[#F3C860]'}`}>
                {String(hud.timer).padStart(2, '0')}
              </span>
            </div>

            {/* Opponent Health */}
            <div>
              <div className="flex items-baseline justify-between mb-0.5">
                <span className="font-mono-num text-xs font-bold text-red-300">
                  {Math.round(hud.opponentHp)}%
                </span>
                <span className="font-athletic text-base md:text-lg font-extrabold text-[#F8F1E1] uppercase leading-none truncate">
                  {opponent.name}
                </span>
              </div>
              <div className="relative h-3.5 w-full overflow-hidden rounded-sm bg-[#0F182C] border border-red-400/55">
                <div
                  className="absolute inset-y-0 right-0 bg-[#F3C860]/75 transition-[width] duration-200"
                  style={{ width: `${hud.opponentHpTrail}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#DC2626] to-[#FB7185]"
                  style={{ width: `${hud.opponentHp}%` }}
                />
              </div>
              <div className="mt-0.5 h-3.5 text-[10px] font-bold text-right text-red-300 truncate">
                {hud.opponentFrozen ? 'FROZEN' : hud.opponentActiveBuff ?? ''}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Combo Badge & Dynamic Callout */}
      {fightPhase === 'active' && (
        <>
          {hud.playerCombo >= 2 && (
            <div className="absolute left-3 top-[106px] z-20 anim-pop">
              <div className="font-athletic text-2xl font-extrabold italic leading-none text-[#F3C860] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                {hud.playerCombo} HIT
              </div>
              <div className="text-[9px] font-bold tracking-widest text-[#F8F1E1] uppercase">
                Combo
              </div>
            </div>
          )}

          {visibleCallout && (
            <div className="pointer-events-none absolute inset-x-0 top-[24%] z-20 text-center anim-pop">
              <span className="font-display text-3xl font-extrabold tracking-[0.12em] text-[#F3C860] drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)] uppercase">
                {visibleCallout}
              </span>
            </div>
          )}
        </>
      )}

      {/* Countdown 5, 4, 3, 2, 1 */}
      {fightPhase === 'countdown' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div key={hud.countdownValue} className="text-center anim-pop">
            <div className="font-display text-7xl font-extrabold text-[#F3C860] drop-shadow-[0_6px_30px_rgba(0,0,0,0.9)]">
              {hud.countdownValue > 0 ? hud.countdownValue : 'FIGHT!'}
            </div>
          </div>
        </div>
      )}

      {/* Active Custom Mobile Controls */}
      {fightPhase === 'active' && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          {CONTROL_ORDER.map((id) => {
            const item = controlLayout[id];
            const basePx = id === 'joystick' ? 92 : id === 'punch' || id === 'skill' ? 58 : id === 'pause' ? 38 : 48;

            if (id === 'joystick') {
              return (
                <button
                  key={id}
                  type="button"
                  aria-label="Movement joystick"
                  onPointerDown={onJoyDown}
                  onPointerMove={onJoyMove}
                  onPointerUp={onJoyUp}
                  onPointerCancel={onJoyUp}
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    width: `${basePx}px`,
                    height: `${basePx}px`,
                    opacity: item.opacity,
                    transform: `translate(-50%, -50%) scale(${item.scale})`,
                    touchAction: 'none',
                  }}
                  className="pointer-events-auto absolute flex items-center justify-center rounded-full border-2 border-[#CBD5E1]/55 bg-[#0B1325]/60"
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F3C860]/80 bg-[#D4A037]/35"
                    style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                  >
                    <Move className="h-4 w-4 text-[#F3C860]" />
                  </div>
                </button>
              );
            }

            if (id === 'skill') {
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={`Activate ${power.name}`}
                  disabled={skillOnCd}
                  onPointerDown={() => triggerAction('skill', true)}
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    width: `${basePx}px`,
                    height: `${basePx}px`,
                    opacity: skillOnCd ? Math.max(0.45, item.opacity * 0.72) : item.opacity,
                    transform: `translate(-50%, -50%) scale(${item.scale})`,
                    touchAction: 'none',
                  }}
                  className="pointer-events-auto absolute flex items-center justify-center rounded-full bg-[#1C1609]/92 text-[#F3C860] active:scale-95"
                >
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 60 60">
                    <circle cx="30" cy="30" r="26" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="4" />
                    <circle
                      cx="30"
                      cy="30"
                      r="26"
                      fill="none"
                      stroke={skillOnCd ? '#94A3B8' : power.accentHex}
                      strokeWidth="4"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={skillOnCd ? ringCircumference * (1 - cdRatio) : 0}
                    />
                  </svg>
                  <div className="relative flex flex-col items-center">
                    {skillOnCd ? (
                      <span className="font-mono-num text-sm font-extrabold text-[#F8F1E1]">
                        {Math.ceil(hud.playerSkillCooldown)}
                      </span>
                    ) : (
                      <>
                        <PowerIcon id={powerId} className="h-5 w-5" />
                        <span className="text-[6.5px] font-bold tracking-wider">SKILL</span>
                      </>
                    )}
                  </div>
                </button>
              );
            }

            return (
              <button
                key={id}
                type="button"
                aria-label={item.label}
                onPointerDown={() => triggerAction(id, true)}
                onPointerUp={() => triggerAction(id, false)}
                onPointerCancel={() => triggerAction(id, false)}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  width: `${basePx}px`,
                  height: `${basePx}px`,
                  opacity: item.opacity,
                  transform: `translate(-50%, -50%) scale(${item.scale})`,
                  touchAction: 'none',
                }}
                className="pointer-events-auto absolute flex flex-col items-center justify-center rounded-full border-2 border-[#D4A037]/72 bg-[#0D172C]/84 text-[#F4EFE6] active:bg-[#D4A037] active:text-[#050914]"
              >
                {id === 'punch' && <Zap className="h-5 w-5" />}
                {id === 'kick' && <Wind className="h-5 w-5" />}
                {id === 'heavy' && <Sparkles className="h-5 w-5" />}
                {id === 'block' && <Shield className="h-4 w-4" />}
                {id === 'dodge' && <Wind className="h-4 w-4" />}
                {id === 'jump' && <ArrowUp className="h-4 w-4" />}
                {id === 'pause' && <Pause className="h-4 w-4" />}
                {id !== 'pause' && (
                  <span className="mt-0.5 text-[7px] font-bold tracking-wider leading-none">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}

          {/* Quiet PC key hint strip tucked bottom-center between mobile thumb clusters */}
          <div className="hidden lg:flex pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 items-center gap-3 rounded-lg bg-[#050914]/72 px-3 py-1 text-[10px] font-mono-num text-[#CBD5E1]/90 whitespace-nowrap border border-white/10">
            <span>{keyBindings.moveLeft}/{keyBindings.moveRight} Move</span>
            <span>{keyBindings.punch} Punch</span>
            <span>{keyBindings.kick} Kick</span>
            <span>{keyBindings.heavy} Heavy</span>
            <span>{keyBindings.block} Block</span>
            <span>{keyBindings.dodge} Dodge</span>
            <span>{keyBindings.jump} Jump</span>
            <span className="text-[#F3C860]">{keyBindings.skill} Skill</span>
          </div>
        </div>
      )}

      {/* FIGHT INTRO OVERLAY */}
      {fightPhase === 'intro' && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-[#050914]/94 via-[#050914]/35 to-[#050914]/82 p-4 pt-28">
          <div className="text-center anim-fade-up">
            <div className="font-mono-num text-xs font-bold tracking-[0.25em] text-[#F3C860]">
              {stageText}
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-[#F8F1E1] tracking-wider">
              {arena.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#CBD5E1]">{arena.atmosphere}</p>
          </div>

          <div className="mx-auto w-full max-w-[540px] space-y-3 pb-3 anim-fade-up">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-[#D4A037]/38 bg-[#0B1325]/92 p-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-[#D4A037]/55">
                  <FighterPortrait fighter={player} />
                </div>
                <div className="min-w-0">
                  <div className="font-athletic text-xl font-extrabold text-[#F8F1E1] uppercase truncate">
                    {player.name}
                  </div>
                  <div className="text-xs text-[#F3C860] truncate">{player.style}</div>
                </div>
              </div>

              <span className="font-display text-2xl font-extrabold text-[#F3C860] px-2">VS</span>

              <div className="flex items-center justify-end gap-2.5 min-w-0">
                <div className="min-w-0 text-right">
                  <div className="font-athletic text-xl font-extrabold text-[#F8F1E1] uppercase truncate">
                    {opponent.name}
                  </div>
                  <div className="text-xs text-red-300 truncate">{opponent.style}</div>
                </div>
                <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-red-400/55">
                  <FighterPortrait fighter={opponent} />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartFight}
              className="gold-btn w-full rounded-xl py-3 font-display text-2xl font-extrabold tracking-[0.2em] uppercase"
            >
              Fight
            </button>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {fightPhase === 'paused' && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center p-5 bg-[#040812]/82">
          <div className="w-full max-w-[300px] rounded-2xl border border-[#D4A037]/50 bg-[#0B1325] p-5 space-y-2.5 anim-fade-up">
            <h2 className="text-center font-display text-2xl font-bold tracking-[0.15em] text-[#F3C860] pb-2 border-b border-white/10">
              PAUSED
            </h2>
            <button
              type="button"
              onClick={onResume}
              className="gold-btn w-full rounded-xl py-2.5 flex items-center justify-center gap-2 font-athletic text-lg font-extrabold uppercase tracking-wider"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume
            </button>
            <button
              type="button"
              onClick={onRestartFight}
              className="w-full rounded-xl border border-white/15 bg-[#12203B] py-2.5 flex items-center justify-center gap-2 text-sm font-semibold text-[#E2E8F0] hover:border-[#D4A037]/50"
            >
              <RotateCcw className="h-4 w-4" />
              Restart Fight
            </button>
            <button
              type="button"
              onClick={onOpenControls}
              className="w-full rounded-xl border border-white/15 bg-[#12203B] py-2.5 flex items-center justify-center gap-2 text-sm font-semibold text-[#E2E8F0] hover:border-[#D4A037]/50"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Control Settings
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full rounded-xl border border-white/15 bg-[#12203B] py-2.5 flex items-center justify-center gap-2 text-sm font-semibold text-[#E2E8F0] hover:border-[#D4A037]/50"
            >
              <Settings className="h-4 w-4" />
              Sound Settings
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              className="w-full rounded-xl border border-red-400/35 bg-red-950/35 py-2.5 flex items-center justify-center gap-2 text-sm font-semibold text-red-200 hover:bg-red-950/55"
            >
              <Home className="h-4 w-4" />
              Exit to Menu
            </button>
          </div>
        </div>
      )}

      {/* VICTORY SCREEN */}
      {fightPhase === 'victory' && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center p-5 bg-[#040812]/80">
          <div className="w-full max-w-[330px] rounded-2xl border border-[#F3C860]/60 bg-[#0B1325] p-5 space-y-4 anim-fade-up">
            <div className="text-center">
              <div className="text-xs font-mono-num text-[#F3C860]">{stageText} CLEAR</div>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[0.12em] text-[#F3C860]">
                YOU WIN
              </h2>
              <p className="mt-1 text-xs text-[#CBD5E1]">
                Defeated <span className="font-bold text-[#F8F1E1]">{opponent.name}</span> ({opponent.style})
              </p>
            </div>

            {matchStats && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#070D1B] border border-white/10 p-3 text-xs">
                <div>
                  <div className="text-[#94A3B8]">Damage Dealt</div>
                  <div className="font-mono-num text-base font-bold text-[#F3C860]">
                    {Math.round(matchStats.damageDealt)}
                  </div>
                </div>
                <div>
                  <div className="text-[#94A3B8]">Max Combo</div>
                  <div className="font-mono-num text-base font-bold text-[#F8F1E1]">
                    {matchStats.maxCombo} hits
                  </div>
                </div>
                <div>
                  <div className="text-[#94A3B8]">Hits Landed</div>
                  <div className="font-mono-num text-base font-bold text-[#F8F1E1]">
                    {matchStats.hitsLanded}
                  </div>
                </div>
                <div>
                  <div className="text-[#94A3B8]">Skills Used</div>
                  <div className="font-mono-num text-base font-bold text-[#38BDF8]">
                    {matchStats.skillsUsed}
                  </div>
                </div>
              </div>
            )}

            {nextOpp && nextArena && (
              <div className="flex items-center gap-2.5 rounded-xl border border-[#D4A037]/30 bg-[#12203B] p-2.5">
                <div className="h-12 w-11 shrink-0 overflow-hidden rounded-lg border border-[#D4A037]/45">
                  <FighterPortrait fighter={nextOpp} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[9.5px] font-mono-num text-[#F3C860]">NEXT OPPONENT</div>
                  <div className="font-athletic text-lg font-bold text-[#F8F1E1] uppercase leading-tight truncate">
                    {nextOpp.name} · {nextOpp.style}
                  </div>
                  <div className="text-[10px] text-[#9FB0C9] truncate">{nextArena.name}</div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onNextOpponent}
              className="gold-btn w-full rounded-xl py-3 flex items-center justify-center gap-2 font-athletic text-xl font-extrabold tracking-widest uppercase"
            >
              Next Opponent
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* DEFEAT SCREEN */}
      {fightPhase === 'defeat' && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center p-5 bg-[#040812]/82">
          <div className="w-full max-w-[310px] rounded-2xl border border-red-400/50 bg-[#0B1325] p-5 space-y-4 anim-fade-up">
            <div className="text-center">
              <div className="text-xs font-mono-num text-red-300">{stageText}</div>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[0.12em] text-red-300">
                YOU LOSE
              </h2>
              <p className="mt-1 text-xs text-[#CBD5E1]">
                {opponent.name} claimed this round. Rise and strike back.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={onRestartFight}
                className="gold-btn w-full rounded-xl py-3 font-athletic text-xl font-extrabold tracking-widest uppercase"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="w-full rounded-xl border border-white/15 bg-[#12203B] py-2.5 text-sm font-semibold text-[#E2E8F0]"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BAHUBAL CHAMPION FINALE */}
      {fightPhase === 'champion' && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col justify-between bg-gradient-to-t from-[#050914]/96 via-[#050914]/38 to-[#050914]/86 p-4">
          <div className="pt-8 text-center anim-pop">
            <Trophy className="mx-auto h-12 w-12 text-[#F3C860]" />
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[0.12em] text-[#F3C860]">
              BAHUBAL CHAMPION!
            </h2>
            <p className="mt-1 text-xs text-[#E2E8F0]">
              {player.name} conquered all 9 challengers across every arena.
            </p>
          </div>

          <div className="mx-auto w-full max-w-[680px] space-y-2.5 pb-2 anim-fade-up">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#D4A037]/40 bg-[#0B1325]/92 p-3 text-center">
              <div>
                <div className="font-mono-num text-lg font-extrabold text-[#F3C860]">
                  {tournament.totalWins}
                </div>
                <div className="text-[9.5px] text-[#94A3B8]">Total Wins</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-extrabold text-[#F8F1E1]">
                  {Math.round(tournament.totalDamageDealt)}
                </div>
                <div className="text-[9.5px] text-[#94A3B8]">Damage</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-extrabold text-[#38BDF8]">
                  {tournament.bestCombo}
                </div>
                <div className="text-[9.5px] text-[#94A3B8]">Best Combo</div>
              </div>
            </div>

            <div className="rounded-xl border border-white/12 bg-[#0B1325]/92 p-2.5">
              <div className="text-[10px] font-mono-num text-[#F3C860] mb-2">
                DEFEATED OPPONENTS (09 / 09)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {tournament.opponentOrder.map((oppId) => {
                  const f = FIGHTER_MAP[oppId];
                  return (
                    <div
                      key={oppId}
                      className="flex items-center gap-1.5 rounded-lg bg-[#12203B] border border-[#D4A037]/25 px-1.5 py-1"
                    >
                      <div className="h-6 w-5 shrink-0 overflow-hidden rounded">
                        <FighterPortrait fighter={f} />
                      </div>
                      <span className="font-athletic text-[11px] font-bold text-[#F4EFE6] truncate uppercase">
                        {f.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onRestartTournament}
                className="gold-btn flex-1 rounded-xl py-3 font-athletic text-lg font-extrabold uppercase tracking-wider"
              >
                New Tournament
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="rounded-xl border border-white/20 bg-[#12203B] px-4 py-3 font-athletic text-lg font-bold uppercase text-[#F4EFE6]"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
