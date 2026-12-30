export type FighterId =
  | 'tathastu'
  | 'loha'
  | 'master'
  | 'agni'
  | 'juwala'
  | 'guru'
  | 'mala'
  | 'bhala'
  | 'sakra'
  | 'baarn';

export type PowerId =
  | 'mega_bomb'
  | 'freeze'
  | 'thunder'
  | 'shadow_dash'
  | 'iron_shield'
  | 'health_boost'
  | 'rage_mode'
  | 'earthquake'
  | 'speed_burst'
  | 'counter_master';

export type ArenaId =
  | 'colosseum'
  | 'rooftop_sunset'
  | 'mountain_temple'
  | 'industrial_factory'
  | 'indian_street_night'
  | 'martial_courtyard'
  | 'royal_palace'
  | 'underground_club'
  | 'rainy_rooftop'
  | 'village_akhada';

export type ColorGradeMode = 'leica_daylight' | 'cinema_warm' | 'golden_epic';

export type GameScreen =
  | 'loading'
  | 'character_select'
  | 'power_select'
  | 'control_editor'
  | 'keyboard_settings'
  | 'fight';

export type FightPhase =
  | 'intro'
  | 'entrance'
  | 'countdown'
  | 'active'
  | 'paused'
  | 'ko'
  | 'victory'
  | 'defeat'
  | 'champion';

export type AnimState =
  | 'idle'
  | 'pose'
  | 'walk'
  | 'run'
  | 'punch'
  | 'heavyPunch'
  | 'kick'
  | 'heavyKick'
  | 'block'
  | 'dodge'
  | 'jump'
  | 'hit'
  | 'knockback'
  | 'knockdown'
  | 'recovery'
  | 'victory'
  | 'defeat'
  | 'entrance'
  | 'skill';

export interface FighterProfile {
  id: FighterId;
  index: number;
  name: string;
  style: string;
  origin: string;
  bio: string;
  strength: number;
  speed: number;
  defence: number;
  specialPreview: string;
  defaultPower: PowerId;
  // Visual anatomy & outfit configuration
  skinTone: string;
  skinDark: string;
  hairColor: string;
  hairStyle: 'fade' | 'buzz' | 'sidepart' | 'spiky' | 'undercut' | 'topknot' | 'ponytail' | 'crop' | 'bandanna' | 'thick_swept';
  facialHair: 'clean' | 'stubble' | 'full_beard' | 'goatee' | 'mustache' | 'none';
  outfitType: 'colosseum_champion' | 'tank_jogger' | 'singlet_jogger' | 'gi' | 'muaythai' | 'jersey_track' | 'kungfu' | 'dobok' | 'rashguard' | 'street_tee' | 'kushti';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  wrapColor: string;
  shoeColor: string;
  // Proportions
  heightScale: number;
  shoulderScale: number;
  torsoScale: number;
  limbScale: number;
  stanceStyle: 'boxing' | 'wrestling' | 'karate' | 'muaythai' | 'kickboxing' | 'kungfu' | 'taekwondo' | 'mma' | 'street' | 'kushti';
  hasHeadband?: boolean;
  hasBandanna?: boolean;
  hasNecklace?: boolean;
  isFemale?: boolean;
  // AI tendencies
  aiAggression: number;
  aiBlockRate: number;
  aiDodgeRate: number;
  aiHeavyBias: number;
  aiKickBias: number;
  aiCounterRate: number;
}

export interface PowerDefinition {
  id: PowerId;
  name: string;
  shortDesc: string;
  detailDesc: string;
  effectLabel: string;
  cooldownSec: number;
  durationSec: number;
  damagePct: number;
  healPct: number;
  accentHex: string;
  glowHex: string;
  iconKey: PowerId;
}

export interface ArenaDefinition {
  id: ArenaId;
  stageNumber: number;
  defaultOpponentId: FighterId;
  name: string;
  location: string;
  atmosphere: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  particleColor: string;
  floorPrimary: string;
  floorSecondary: string;
  ambienceType: 'colosseum' | 'sunset' | 'temple' | 'factory' | 'street' | 'courtyard' | 'palace' | 'club' | 'rain' | 'akhada';
}

export type ControlId =
  | 'joystick'
  | 'punch'
  | 'kick'
  | 'heavy'
  | 'block'
  | 'dodge'
  | 'jump'
  | 'skill'
  | 'pause';

export interface ControlLayoutItem {
  id: ControlId;
  label: string;
  /** X center as percentage (0–100) of the 9:16 canvas width */
  x: number;
  /** Y center as percentage (0–100) of the 9:16 canvas height */
  y: number;
  /** Scale multiplier (0.65–1.45) */
  scale: number;
  /** Opacity (0.3–1.0) */
  opacity: number;
}

export type KeyboardAction =
  | 'moveLeft'
  | 'moveRight'
  | 'punch'
  | 'kick'
  | 'heavy'
  | 'block'
  | 'dodge'
  | 'jump'
  | 'skill'
  | 'pause';

export type KeyBindings = Record<KeyboardAction, string>;

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface MatchStats {
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  maxCombo: number;
  skillsUsed: number;
  blocksLanded: number;
  dodgesUsed: number;
  timeRemaining: number;
  wonByTimeout: boolean;
  isDraw: boolean;
}

export interface TournamentState {
  stageIndex: number; // 0 to 8
  opponentOrder: FighterId[];
  defeatedOpponents: FighterId[];
  totalWins: number;
  totalDamageDealt: number;
  totalHitsLanded: number;
  bestCombo: number;
  totalSkillsUsed: number;
  completed: boolean;
}

export interface PersistedGameState {
  selectedFighterId: FighterId;
  fighterConfirmed: boolean;
  selectedPowerId: PowerId;
  powerEquipped: boolean;
  coins: number;
  controlLayout: Record<ControlId, ControlLayoutItem>;
  keyBindings: KeyBindings;
  audio: AudioSettings;
  colorGrade: ColorGradeMode;
  tournament: TournamentState;
}

export interface CombatHudSnapshot {
  playerHp: number;
  playerHpTrail: number;
  opponentHp: number;
  opponentHpTrail: number;
  timer: number;
  playerSkillCooldown: number;
  opponentSkillCooldown: number;
  playerCombo: number;
  opponentCombo: number;
  playerActiveBuff: string | null;
  opponentActiveBuff: string | null;
  playerFrozen: boolean;
  opponentFrozen: boolean;
  playerRage: boolean;
  playerShield: boolean;
  playerSpeed: boolean;
  playerCounter: boolean;
  lastCallout: string;
  calloutSeq: number;
  countdownValue: number;
}
