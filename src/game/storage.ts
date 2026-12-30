import {
  DEFAULT_CONTROL_LAYOUT,
  DEFAULT_KEY_BINDINGS,
  FIGHTER_MAP,
  POWER_MAP,
  buildOpponentOrder,
} from './data';
import type {
  ControlId,
  ControlLayoutItem,
  FighterId,
  PersistedGameState,
  PowerId,
} from './types';

const STORAGE_KEY = 'bahubal_game_state_v1';

export function cloneDefaultLayout(): Record<ControlId, ControlLayoutItem> {
  const out = {} as Record<ControlId, ControlLayoutItem>;
  (Object.keys(DEFAULT_CONTROL_LAYOUT) as ControlId[]).forEach((key) => {
    out[key] = { ...DEFAULT_CONTROL_LAYOUT[key] };
  });
  return out;
}

export function createDefaultState(): PersistedGameState {
  const selectedFighterId: FighterId = 'tathastu';
  return {
    selectedFighterId,
    fighterConfirmed: false,
    selectedPowerId: 'mega_bomb',
    powerEquipped: false,
    coins: 2500,
    controlLayout: cloneDefaultLayout(),
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
    audio: {
      musicVolume: 0.45,
      sfxVolume: 0.72,
      muted: false,
    },
    colorGrade: 'leica_daylight',
    tournament: {
      stageIndex: 0,
      opponentOrder: buildOpponentOrder(selectedFighterId),
      defeatedOpponents: [],
      totalWins: 0,
      totalDamageDealt: 0,
      totalHitsLanded: 0,
      bestCombo: 0,
      totalSkillsUsed: 0,
      completed: false,
    },
  };
}

export function loadGameState(): PersistedGameState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedGameState>;
    const defaults = createDefaultState();

    const selectedFighterId: FighterId =
      parsed.selectedFighterId && FIGHTER_MAP[parsed.selectedFighterId]
        ? parsed.selectedFighterId
        : defaults.selectedFighterId;

    const selectedPowerId: PowerId =
      parsed.selectedPowerId && POWER_MAP[parsed.selectedPowerId]
        ? parsed.selectedPowerId
        : defaults.selectedPowerId;

    const mergedLayout = cloneDefaultLayout();
    if (parsed.controlLayout) {
      (Object.keys(mergedLayout) as ControlId[]).forEach((id) => {
        const item = parsed.controlLayout?.[id];
        if (item && typeof item.x === 'number' && typeof item.y === 'number') {
          mergedLayout[id] = {
            ...mergedLayout[id],
            x: Math.max(5, Math.min(96, item.x)),
            y: Math.max(8, Math.min(93, item.y)),
            scale: Math.max(0.65, Math.min(1.45, item.scale ?? 1)),
            opacity: Math.max(0.3, Math.min(1, item.opacity ?? 0.9)),
          };
        }
      });
    }

    const mergedKeys = {
      ...DEFAULT_KEY_BINDINGS,
      ...(parsed.keyBindings ?? {}),
    };

    const audio = {
      musicVolume:
        typeof parsed.audio?.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.audio.musicVolume))
          : defaults.audio.musicVolume,
      sfxVolume:
        typeof parsed.audio?.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.audio.sfxVolume))
          : defaults.audio.sfxVolume,
      muted: Boolean(parsed.audio?.muted),
    };

    const validOrder =
      Array.isArray(parsed.tournament?.opponentOrder) &&
      parsed.tournament!.opponentOrder.length === 9 &&
      parsed.tournament!.opponentOrder.every((id) => FIGHTER_MAP[id] && id !== selectedFighterId)
        ? parsed.tournament!.opponentOrder
        : buildOpponentOrder(selectedFighterId);

    const stageIndex =
      typeof parsed.tournament?.stageIndex === 'number'
        ? Math.max(0, Math.min(8, parsed.tournament.stageIndex))
        : 0;

    return {
      selectedFighterId,
      fighterConfirmed: Boolean(parsed.fighterConfirmed),
      selectedPowerId,
      powerEquipped: Boolean(parsed.powerEquipped),
      coins: typeof parsed.coins === 'number' ? parsed.coins : defaults.coins,
      controlLayout: mergedLayout,
      keyBindings: mergedKeys,
      audio,
      colorGrade:
        parsed.colorGrade === 'cinema_warm' || parsed.colorGrade === 'golden_epic' || parsed.colorGrade === 'leica_daylight'
          ? parsed.colorGrade
          : 'leica_daylight',
      tournament: {
        stageIndex,
        opponentOrder: validOrder,
        defeatedOpponents: Array.isArray(parsed.tournament?.defeatedOpponents)
          ? parsed.tournament!.defeatedOpponents.filter((id) => Boolean(FIGHTER_MAP[id]))
          : [],
        totalWins: typeof parsed.tournament?.totalWins === 'number' ? parsed.tournament.totalWins : 0,
        totalDamageDealt:
          typeof parsed.tournament?.totalDamageDealt === 'number'
            ? parsed.tournament.totalDamageDealt
            : 0,
        totalHitsLanded:
          typeof parsed.tournament?.totalHitsLanded === 'number'
            ? parsed.tournament.totalHitsLanded
            : 0,
        bestCombo: typeof parsed.tournament?.bestCombo === 'number' ? parsed.tournament.bestCombo : 0,
        totalSkillsUsed:
          typeof parsed.tournament?.totalSkillsUsed === 'number'
            ? parsed.tournament.totalSkillsUsed
            : 0,
        completed: Boolean(parsed.tournament?.completed),
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveGameState(state: PersistedGameState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
