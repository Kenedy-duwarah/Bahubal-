import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BahubalStage } from './components/BahubalStage';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { ControlEditorScreen } from './components/ControlEditorScreen';
import { FightHudScreen } from './components/FightHudScreen';
import { KeyboardSettingsScreen } from './components/KeyboardSettingsScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { PowerSelectScreen } from './components/PowerSelectScreen';
import { SettingsModal } from './components/SettingsModal';
import { audioEngine } from './game/audio';
import type { CombatInput } from './game/combatLogic';
import { ARENAS, ROUND_DURATION_SEC, buildOpponentOrder } from './game/data';
import { loadGameState, saveGameState } from './game/storage';
import type {
  AudioSettings,
  ColorGradeMode,
  CombatHudSnapshot,
  ControlId,
  ControlLayoutItem,
  FightPhase,
  FighterId,
  GameScreen,
  KeyBindings,
  MatchStats,
  PersistedGameState,
  PowerId,
} from './game/types';

const INITIAL_HUD: CombatHudSnapshot = {
  playerHp: 100,
  playerHpTrail: 100,
  opponentHp: 100,
  opponentHpTrail: 100,
  timer: ROUND_DURATION_SEC,
  playerSkillCooldown: 0,
  opponentSkillCooldown: 0,
  playerCombo: 0,
  opponentCombo: 0,
  playerActiveBuff: null,
  opponentActiveBuff: null,
  playerFrozen: false,
  opponentFrozen: false,
  playerRage: false,
  playerShield: false,
  playerSpeed: false,
  playerCounter: false,
  lastCallout: '',
  calloutSeq: 0,
  countdownValue: 5,
};

export default function App() {
  const [gameState, setGameState] = useState<PersistedGameState>(() => loadGameState());
  const [screen, setScreen] = useState<GameScreen>('loading');
  const [showSettings, setShowSettings] = useState(false);
  const [cameraAngle, setCameraAngle] = useState<'front' | 'threeQuarter' | 'side' | 'back'>('threeQuarter');
  const [previewPoseToken, setPreviewPoseToken] = useState(0);
  const [previewPowerToken, setPreviewPowerToken] = useState(0);
  const [fightPhase, setFightPhase] = useState<FightPhase>('intro');
  const [matchResetToken, setMatchResetToken] = useState(0);
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const [matchStats, setMatchStats] = useState<MatchStats | null>(null);
  const [callout, setCallout] = useState<{ text: string; seq: number }>({ text: '', seq: 0 });
  const [returnToFightAfterControls, setReturnToFightAfterControls] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissRotateHint, setDismissRotateHint] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsPortraitMobile(window.innerWidth < 768 && window.innerHeight > window.innerWidth * 1.05);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const combatInputRef = useRef<CombatInput>({
    moveX: 0,
    punch: false,
    kick: false,
    heavy: false,
    block: false,
    dodge: false,
    jump: false,
    skill: false,
  });

  // Persist every meaningful game state update to localStorage
  useEffect(() => {
    saveGameState(gameState);
  }, [gameState]);

  // Sync audio preferences & unlock audio on first user gesture
  useEffect(() => {
    audioEngine.updateSettings(gameState.audio);
  }, [gameState.audio]);

  useEffect(() => {
    const unlock = () => audioEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Update background music mood & arena ambience on screen changes
  useEffect(() => {
    if (screen === 'loading') {
      audioEngine.setMood('loading');
      audioEngine.startArenaAmbience(null);
    } else if (screen === 'fight') {
      const arena = ARENAS[Math.max(0, Math.min(8, gameState.tournament.stageIndex))];
      audioEngine.setMood(fightPhase === 'champion' ? 'champion' : 'combat');
      audioEngine.startArenaAmbience(arena.ambienceType);
    } else {
      audioEngine.setMood('menu');
      audioEngine.startArenaAmbience(null);
    }
  }, [screen, gameState.tournament.stageIndex, fightPhase]);

  const currentOpponentId: FighterId =
    gameState.tournament.opponentOrder[gameState.tournament.stageIndex] ?? 'loha';

  const handleLoaded = useCallback(() => {
    setScreen('character_select');
  }, []);

  const handleSelectFighter = useCallback((id: FighterId) => {
    audioEngine.playCharacterSwitch();
    setGameState((prev) => ({
      ...prev,
      selectedFighterId: id,
      fighterConfirmed: false,
    }));
  }, []);

  const handleConfirmFighter = useCallback(() => {
    audioEngine.playSelectConfirm();
    setPreviewPoseToken((t) => t + 1);
    setGameState((prev) => {
      const fighterChanged = prev.tournament.opponentOrder.includes(prev.selectedFighterId);
      return {
        ...prev,
        fighterConfirmed: true,
        tournament: fighterChanged
          ? {
              stageIndex: 0,
              opponentOrder: buildOpponentOrder(prev.selectedFighterId),
              defeatedOpponents: [],
              totalWins: 0,
              totalDamageDealt: 0,
              totalHitsLanded: 0,
              bestCombo: 0,
              totalSkillsUsed: 0,
              completed: false,
            }
          : prev.tournament,
      };
    });
  }, []);

  const handleSelectPower = useCallback((id: PowerId) => {
    audioEngine.playUiClick();
    setGameState((prev) => ({
      ...prev,
      selectedPowerId: id,
    }));
    setPreviewPowerToken((t) => t + 1);
  }, []);

  const handleEquipPower = useCallback((id: PowerId) => {
    audioEngine.playSkill(id);
    setGameState((prev) => ({
      ...prev,
      selectedPowerId: id,
      powerEquipped: true,
    }));
  }, []);

  const handleSaveLayout = useCallback((next: Record<ControlId, ControlLayoutItem>) => {
    audioEngine.playSelectConfirm();
    setGameState((prev) => ({ ...prev, controlLayout: next }));
  }, []);

  const handleSaveKeyBindings = useCallback((next: KeyBindings) => {
    audioEngine.playUiClick();
    setGameState((prev) => ({ ...prev, keyBindings: next }));
  }, []);

  const handleAudioChange = useCallback((next: AudioSettings) => {
    setGameState((prev) => ({ ...prev, audio: next }));
  }, []);

  const handleColorGradeChange = useCallback((next: ColorGradeMode) => {
    audioEngine.playUiClick();
    setGameState((prev) => ({ ...prev, colorGrade: next }));
  }, []);

  const handleEnterFight = useCallback(() => {
    audioEngine.playEntranceHorn();
    setHud(INITIAL_HUD);
    setMatchStats(null);
    setFightPhase('intro');
    setMatchResetToken((t) => t + 1);
    setScreen('fight');
  }, []);

  const handlePhaseChange = useCallback((phase: FightPhase, stats?: MatchStats) => {
    setFightPhase(phase);
    if (stats) {
      setMatchStats(stats);
    }
    if ((phase === 'victory' || phase === 'champion') && stats) {
      setGameState((prev) => {
        const oppId = prev.tournament.opponentOrder[prev.tournament.stageIndex];
        const defeated = prev.tournament.defeatedOpponents.includes(oppId)
          ? prev.tournament.defeatedOpponents
          : [...prev.tournament.defeatedOpponents, oppId];
        return {
          ...prev,
          coins: prev.coins + (phase === 'champion' ? 2000 : 350),
          tournament: {
            ...prev.tournament,
            defeatedOpponents: defeated,
            totalWins: prev.tournament.totalWins + 1,
            totalDamageDealt: prev.tournament.totalDamageDealt + stats.damageDealt,
            totalHitsLanded: prev.tournament.totalHitsLanded + stats.hitsLanded,
            bestCombo: Math.max(prev.tournament.bestCombo, stats.maxCombo),
            totalSkillsUsed: prev.tournament.totalSkillsUsed + stats.skillsUsed,
            completed: phase === 'champion',
          },
        };
      });
    }
  }, []);

  const handleCallout = useCallback((text: string) => {
    setCallout((prev) => ({ text, seq: prev.seq + 1 }));
  }, []);

  const handleNextOpponent = useCallback(() => {
    audioEngine.playEntranceHorn();
    setGameState((prev) => ({
      ...prev,
      tournament: {
        ...prev.tournament,
        stageIndex: Math.min(8, prev.tournament.stageIndex + 1),
      },
    }));
    setHud(INITIAL_HUD);
    setMatchStats(null);
    setFightPhase('intro');
    setMatchResetToken((t) => t + 1);
  }, []);

  const handleRestartFight = useCallback(() => {
    audioEngine.playUiClick();
    setHud(INITIAL_HUD);
    setMatchStats(null);
    setFightPhase('intro');
    setMatchResetToken((t) => t + 1);
  }, []);

  const handleRestartTournament = useCallback(() => {
    audioEngine.playEntranceHorn();
    setGameState((prev) => ({
      ...prev,
      tournament: {
        stageIndex: 0,
        opponentOrder: buildOpponentOrder(prev.selectedFighterId),
        defeatedOpponents: [],
        totalWins: 0,
        totalDamageDealt: 0,
        totalHitsLanded: 0,
        bestCombo: 0,
        totalSkillsUsed: 0,
        completed: false,
      },
    }));
    setHud(INITIAL_HUD);
    setMatchStats(null);
    setFightPhase('intro');
    setMatchResetToken((t) => t + 1);
  }, []);

  const hasProgress =
    gameState.tournament.defeatedOpponents.length > 0 && !gameState.tournament.completed;
  const stageLabel = `FIGHT ${String(gameState.tournament.stageIndex + 1).padStart(2, '0')} / 09`;

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#050914]">
      {/* Full-Screen Landscape Game Viewport (PC & rotated phone) */}
      <div className="relative h-full w-full overflow-hidden bg-[#050914]">
        {/* Persistent Unified 3D Viewport */}
        <BahubalStage
          screen={screen}
          selectedFighterId={gameState.selectedFighterId}
          selectedPowerId={gameState.selectedPowerId}
          opponentId={currentOpponentId}
          stageIndex={gameState.tournament.stageIndex}
          fightPhase={fightPhase}
          previewPoseToken={previewPoseToken}
          previewPowerToken={previewPowerToken}
          previewCameraAngle={cameraAngle}
          matchResetToken={matchResetToken}
          colorGrade={gameState.colorGrade}
          combatInputRef={combatInputRef}
          onHudUpdate={setHud}
          onPhaseChange={handlePhaseChange}
          onCallout={handleCallout}
        />

        {/* Active Screen Layer */}
        {screen === 'loading' && <LoadingScreen onLoaded={handleLoaded} />}

        {screen === 'character_select' && (
          <CharacterSelectScreen
            selectedFighterId={gameState.selectedFighterId}
            fighterConfirmed={gameState.fighterConfirmed}
            coins={gameState.coins}
            hasTournamentProgress={hasProgress}
            tournamentStageLabel={stageLabel}
            onSelectFighter={handleSelectFighter}
            onConfirmFighter={handleConfirmFighter}
            onContinueToPowers={() => {
              audioEngine.playUiClick();
              setScreen('power_select');
              setPreviewPowerToken((t) => t + 1);
            }}
            onResumeTournament={handleEnterFight}
            onBack={() => {
              audioEngine.playUiClick();
              setScreen('loading');
            }}
            onOpenSettings={() => {
              audioEngine.playUiClick();
              setShowSettings(true);
            }}
            onTriggerPose={() => {
              audioEngine.playPose();
              setPreviewPoseToken((t) => t + 1);
            }}
            cameraAngle={cameraAngle}
            onChangeCameraAngle={(angle) => {
              audioEngine.playUiClick();
              setCameraAngle(angle);
            }}
          />
        )}

        {screen === 'power_select' && (
          <PowerSelectScreen
            selectedPowerId={gameState.selectedPowerId}
            powerEquipped={gameState.powerEquipped}
            onSelectPower={handleSelectPower}
            onEquipPower={handleEquipPower}
            onPreviewPower={() => {
              audioEngine.playSkill(gameState.selectedPowerId);
              setPreviewPowerToken((t) => t + 1);
            }}
            onContinue={() => {
              audioEngine.playUiClick();
              setReturnToFightAfterControls(false);
              setScreen('control_editor');
            }}
            onBack={() => {
              audioEngine.playUiClick();
              setScreen('character_select');
            }}
            onOpenSettings={() => {
              audioEngine.playUiClick();
              setShowSettings(true);
            }}
          />
        )}

        {screen === 'control_editor' && (
          <ControlEditorScreen
            layout={gameState.controlLayout}
            onSaveLayout={handleSaveLayout}
            onContinue={() => {
              audioEngine.playUiClick();
              if (returnToFightAfterControls) {
                setReturnToFightAfterControls(false);
                setScreen('fight');
              } else {
                setScreen('keyboard_settings');
              }
            }}
            onBack={() => {
              audioEngine.playUiClick();
              if (returnToFightAfterControls) {
                setReturnToFightAfterControls(false);
                setScreen('fight');
              } else {
                setScreen('power_select');
              }
            }}
          />
        )}

        {screen === 'keyboard_settings' && (
          <KeyboardSettingsScreen
            keyBindings={gameState.keyBindings}
            onSaveKeyBindings={handleSaveKeyBindings}
            onContinueToArena={handleEnterFight}
            onBack={() => {
              audioEngine.playUiClick();
              setScreen('control_editor');
            }}
          />
        )}

        {screen === 'fight' && (
          <FightHudScreen
            playerId={gameState.selectedFighterId}
            opponentId={currentOpponentId}
            powerId={gameState.selectedPowerId}
            stageIndex={gameState.tournament.stageIndex}
            fightPhase={fightPhase}
            hud={hud}
            matchStats={matchStats}
            tournament={gameState.tournament}
            controlLayout={gameState.controlLayout}
            keyBindings={gameState.keyBindings}
            calloutText={callout.text}
            calloutSeq={callout.seq}
            combatInputRef={combatInputRef}
            onStartFight={() => {
              audioEngine.playEntranceHorn();
              setFightPhase('entrance');
            }}
            onPause={() => {
              audioEngine.playUiClick();
              setFightPhase('paused');
            }}
            onResume={() => {
              audioEngine.playUiClick();
              setFightPhase('active');
            }}
            onRestartFight={handleRestartFight}
            onNextOpponent={handleNextOpponent}
            onOpenControls={() => {
              audioEngine.playUiClick();
              setReturnToFightAfterControls(true);
              setScreen('control_editor');
            }}
            onOpenSettings={() => {
              audioEngine.playUiClick();
              setShowSettings(true);
            }}
            onExitToMenu={() => {
              audioEngine.playUiClick();
              setScreen('character_select');
            }}
            onRestartTournament={handleRestartTournament}
          />
        )}

        {showSettings && (
          <SettingsModal
            audio={gameState.audio}
            colorGrade={gameState.colorGrade}
            onChange={handleAudioChange}
            onColorGradeChange={handleColorGradeChange}
            onClose={() => {
              audioEngine.playUiClick();
              setShowSettings(false);
            }}
          />
        )}

        {/* Friendly Rotate Phone overlay on vertical mobile screens */}
        {isPortraitMobile && !dismissRotateHint && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 text-center bg-[#050914]/94">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F3C860]/55 bg-[#12203B] text-[#F3C860]">
              <RotateCw className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold tracking-[0.12em] text-[#F3C860]">
              ROTATE YOUR PHONE
            </h2>
            <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-[#CBD5E1]">
              Turn your phone horizontally for the full wide-screen fighting experience.
            </p>
            <button
              type="button"
              onClick={() => setDismissRotateHint(true)}
              className="mt-5 rounded-xl border border-[#D4A037]/45 bg-[#12203B] px-5 py-2 text-xs font-semibold text-[#F4EFE6]"
            >
              Continue Anyway
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
