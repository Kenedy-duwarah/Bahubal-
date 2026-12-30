import { FIGHTER_MAP, POWER_MAP, ROUND_DURATION_SEC, SKILL_COOLDOWN_SEC } from './data';
import type {
  AnimState,
  CombatHudSnapshot,
  FightPhase,
  FighterId,
  FighterProfile,
  MatchStats,
  PowerId,
} from './types';

export interface CombatInput {
  moveX: number; // -1 to 1
  punch: boolean;
  kick: boolean;
  heavy: boolean;
  block: boolean;
  dodge: boolean;
  jump: boolean;
  skill: boolean;
}

export type AttackKind = 'punch' | 'heavyPunch' | 'kick' | 'heavyKick' | null;

export interface FighterActorState {
  profile: FighterProfile;
  powerId: PowerId;
  x: number;
  y: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  hpTrail: number;
  attackKind: AttackKind;
  attackElapsed: number;
  attackDuration: number;
  attackHitDone: boolean;
  hitstun: number;
  dodgeTimer: number;
  dodgeDir: number;
  blocking: boolean;
  combo: number;
  comboDecayTimer: number;
  skillCooldown: number;
  freezeTimer: number;
  shieldTimer: number;
  rageTimer: number;
  speedTimer: number;
  counterTimer: number;
  knockdownTimer: number;
  anim: AnimState;
  animRevision: number;
}

export interface CombatEvent {
  type:
    | 'hit'
    | 'block'
    | 'dodge'
    | 'jump'
    | 'punch_swing'
    | 'kick_swing'
    | 'knockdown'
    | 'skill'
    | 'counter'
    | 'countdown'
    | 'fight_start'
    | 'ko'
    | 'victory'
    | 'defeat'
    | 'champion';
  attacker?: 'player' | 'opponent';
  powerId?: PowerId;
  heavy?: boolean;
  x?: number;
  y?: number;
  value?: number;
  label?: string;
}

const ARENA_HALF_WIDTH = 4.6;
const GRAVITY = 21.5;

const ATTACK_SPECS: Record<Exclude<AttackKind, null>, {
  duration: number;
  hitStart: number;
  hitEnd: number;
  range: number;
  damage: number;
  knockback: number;
  heavy: boolean;
}> = {
  punch: { duration: 0.34, hitStart: 0.08, hitEnd: 0.2, range: 1.85, damage: 6.5, knockback: 0.45, heavy: false },
  heavyPunch: { duration: 0.56, hitStart: 0.18, hitEnd: 0.34, range: 2.08, damage: 13.5, knockback: 1.45, heavy: true },
  kick: { duration: 0.44, hitStart: 0.12, hitEnd: 0.26, range: 2.2, damage: 8.5, knockback: 0.72, heavy: false },
  heavyKick: { duration: 0.6, hitStart: 0.2, hitEnd: 0.38, range: 2.42, damage: 15.5, knockback: 1.85, heavy: true },
};

function createActor(fighterId: FighterId, powerId: PowerId, x: number, facing: 1 | -1): FighterActorState {
  return {
    profile: FIGHTER_MAP[fighterId],
    powerId,
    x,
    y: 0,
    vy: 0,
    facing,
    hp: 100,
    hpTrail: 100,
    attackKind: null,
    attackElapsed: 0,
    attackDuration: 0,
    attackHitDone: false,
    hitstun: 0,
    dodgeTimer: 0,
    dodgeDir: 0,
    blocking: false,
    combo: 0,
    comboDecayTimer: 0,
    skillCooldown: 0,
    freezeTimer: 0,
    shieldTimer: 0,
    rageTimer: 0,
    speedTimer: 0,
    counterTimer: 0,
    knockdownTimer: 0,
    anim: 'idle',
    animRevision: 0,
  };
}

export class CombatSimulation {
  public player: FighterActorState;
  public opponent: FighterActorState;
  public stageIndex = 0;
  public phase: FightPhase = 'intro';
  public timer = ROUND_DURATION_SEC;
  public phaseTimer = 0;
  public hitstopTimer = 0;
  public shakeIntensity = 0;
  public lastCallout = '';
  public calloutSeq = 0;
  public countdownShown = 5;
  public stats: MatchStats;
  private aiDecisionTimer = 0;
  private aiDesiredMove = 0;
  private aiWantBlock = false;
  private events: CombatEvent[] = [];

  constructor(playerId: FighterId, playerPower: PowerId, opponentId: FighterId, stageIndex: number) {
    this.stageIndex = stageIndex;
    this.player = createActor(playerId, playerPower, -2.15, 1);
    const oppProfile = FIGHTER_MAP[opponentId];
    this.opponent = createActor(opponentId, oppProfile.defaultPower, 2.15, -1);
    this.stats = this.emptyStats();
  }

  private emptyStats(): MatchStats {
    return {
      damageDealt: 0,
      damageTaken: 0,
      hitsLanded: 0,
      maxCombo: 0,
      skillsUsed: 0,
      blocksLanded: 0,
      dodgesUsed: 0,
      timeRemaining: ROUND_DURATION_SEC,
      wonByTimeout: false,
      isDraw: false,
    };
  }

  public consumeEvents(): CombatEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private setAnim(actor: FighterActorState, anim: AnimState, force = false): void {
    if (actor.anim !== anim || force) {
      actor.anim = anim;
      actor.animRevision++;
    }
  }

  private pushCallout(text: string): void {
    this.lastCallout = text;
    this.calloutSeq++;
  }

  public startEntrance(): void {
    this.phase = 'entrance';
    this.phaseTimer = 0;
    this.player.x = -2.3;
    this.opponent.x = 2.3;
    this.setAnim(this.player, 'entrance', true);
    this.setAnim(this.opponent, 'entrance', true);
  }

  public startCountdown(): void {
    this.phase = 'countdown';
    this.phaseTimer = 0;
    this.countdownShown = 5;
    this.setAnim(this.player, 'idle', true);
    this.setAnim(this.opponent, 'idle', true);
    this.events.push({ type: 'countdown', value: 5 });
  }

  public getHudSnapshot(): CombatHudSnapshot {
    const activeBuffLabel = (a: FighterActorState): string | null => {
      if (a.rageTimer > 0) return `RAGE ${a.rageTimer.toFixed(1)}s`;
      if (a.shieldTimer > 0) return `SHIELD ${a.shieldTimer.toFixed(1)}s`;
      if (a.speedTimer > 0) return `SPEED ${a.speedTimer.toFixed(1)}s`;
      if (a.counterTimer > 0) return 'COUNTER READY';
      return null;
    };

    return {
      playerHp: Math.max(0, this.player.hp),
      playerHpTrail: Math.max(0, this.player.hpTrail),
      opponentHp: Math.max(0, this.opponent.hp),
      opponentHpTrail: Math.max(0, this.opponent.hpTrail),
      timer: Math.max(0, Math.ceil(this.timer)),
      playerSkillCooldown: Math.max(0, this.player.skillCooldown),
      opponentSkillCooldown: Math.max(0, this.opponent.skillCooldown),
      playerCombo: this.player.combo,
      opponentCombo: this.opponent.combo,
      playerActiveBuff: activeBuffLabel(this.player),
      opponentActiveBuff: activeBuffLabel(this.opponent),
      playerFrozen: this.player.freezeTimer > 0,
      opponentFrozen: this.opponent.freezeTimer > 0,
      playerRage: this.player.rageTimer > 0,
      playerShield: this.player.shieldTimer > 0,
      playerSpeed: this.player.speedTimer > 0,
      playerCounter: this.player.counterTimer > 0,
      lastCallout: this.lastCallout,
      calloutSeq: this.calloutSeq,
      countdownValue: this.countdownShown,
    };
  }

  public step(dt: number, playerInput: CombatInput): void {
    // Decay visual trail bars and camera shake
    this.player.hpTrail += (this.player.hp - this.player.hpTrail) * Math.min(1, dt * 4.5);
    this.opponent.hpTrail += (this.opponent.hp - this.opponent.hpTrail) * Math.min(1, dt * 4.5);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);

    if (this.phase === 'paused' || this.phase === 'intro' || this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'champion') {
      return;
    }

    if (this.phase === 'entrance') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= 1.55) {
        this.startCountdown();
      }
      return;
    }

    if (this.phase === 'countdown') {
      this.phaseTimer += dt;
      const nextCount = Math.max(0, 5 - Math.floor(this.phaseTimer * 1.15));
      if (nextCount !== this.countdownShown) {
        this.countdownShown = nextCount;
        if (nextCount > 0) {
          this.events.push({ type: 'countdown', value: nextCount });
        } else {
          this.phase = 'active';
          this.pushCallout('FIGHT!');
          this.events.push({ type: 'fight_start' });
        }
      }
      return;
    }

    if (this.phase === 'ko') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= 1.85) {
        const playerWon = this.player.hp > this.opponent.hp || (this.player.hp === this.opponent.hp && this.opponent.hp <= 0);
        if (playerWon) {
          this.setAnim(this.player, 'victory', true);
          this.phase = this.stageIndex >= 8 ? 'champion' : 'victory';
          this.events.push({ type: this.stageIndex >= 8 ? 'champion' : 'victory' });
        } else {
          this.setAnim(this.opponent, 'victory', true);
          this.phase = 'defeat';
          this.events.push({ type: 'defeat' });
        }
      }
      return;
    }

    // Active combat with hitstop
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.timer = Math.max(0, this.timer - dt);
    this.stats.timeRemaining = Math.ceil(this.timer);
    if (this.timer <= 0) {
      this.finishRound(true);
      return;
    }

    // Update facing toward each other
    if (this.player.x < this.opponent.x) {
      this.player.facing = 1;
      this.opponent.facing = -1;
    } else {
      this.player.facing = -1;
      this.opponent.facing = 1;
    }

    const aiInput = this.computeAiInput(dt);
    this.updateActor(this.player, this.opponent, playerInput, dt, 'player');
    this.updateActor(this.opponent, this.player, aiInput, dt, 'opponent');

    // Prevent fighter overlap on ground
    const dist = Math.abs(this.player.x - this.opponent.x);
    const minSep = 0.92;
    if (dist < minSep && Math.abs(this.player.y - this.opponent.y) < 0.85) {
      const push = (minSep - dist) * 0.5;
      if (this.player.x <= this.opponent.x) {
        this.player.x -= push;
        this.opponent.x += push;
      } else {
        this.player.x += push;
        this.opponent.x -= push;
      }
    }

    this.player.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, this.player.x));
    this.opponent.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, this.opponent.x));

    // Check KO condition
    if (this.player.hp <= 0 || this.opponent.hp <= 0) {
      this.finishRound(false);
    }
  }

  private finishRound(byTimeout: boolean): void {
    this.phase = 'ko';
    this.phaseTimer = 0;
    this.stats.wonByTimeout = byTimeout;
    this.stats.isDraw = byTimeout && Math.abs(this.player.hp - this.opponent.hp) < 0.25;

    if (this.stats.isDraw) {
      this.pushCallout('DRAW!');
      this.events.push({ type: 'ko', label: 'DRAW!' });
      return;
    }

    const playerWins = this.player.hp > this.opponent.hp;
    this.pushCallout(byTimeout ? 'TIME UP!' : 'K.O.!');
    this.events.push({ type: 'ko', label: byTimeout ? 'TIME UP!' : 'K.O.!' });

    if (playerWins) {
      this.setAnim(this.opponent, 'knockdown', true);
      this.setAnim(this.player, 'victory', true);
    } else {
      this.setAnim(this.player, 'defeat', true);
      this.setAnim(this.opponent, 'victory', true);
    }
  }

  private applySkill(caster: FighterActorState, target: FighterActorState, who: 'player' | 'opponent'): void {
    const power = POWER_MAP[caster.powerId];
    caster.skillCooldown = SKILL_COOLDOWN_SEC;
    caster.attackKind = null;
    caster.blocking = false;
    this.setAnim(caster, 'skill', true);

    if (who === 'player') {
      this.stats.skillsUsed++;
      this.pushCallout(power.name.toUpperCase());
    }
    this.events.push({
      type: 'skill',
      attacker: who,
      powerId: caster.powerId,
      x: target.x,
      y: 1.0,
      label: power.name,
    });

    switch (caster.powerId) {
      case 'mega_bomb':
        this.applyDirectDamage(caster, target, 20, 2.2, true, who);
        this.shakeIntensity = 0.72;
        break;
      case 'freeze':
        target.freezeTimer = 3.0;
        target.attackKind = null;
        this.applyDirectDamage(caster, target, 5, 0.2, false, who);
        break;
      case 'thunder':
        this.applyDirectDamage(caster, target, 15, 1.35, true, who);
        this.shakeIntensity = 0.58;
        break;
      case 'shadow_dash': {
        const dest = target.x + target.facing * -1.45;
        caster.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, dest));
        this.applyDirectDamage(caster, target, 6, 0.65, false, who);
        break;
      }
      case 'iron_shield':
        caster.shieldTimer = 4.0;
        break;
      case 'health_boost':
        caster.hp = Math.min(100, caster.hp + 20);
        break;
      case 'rage_mode':
        caster.rageTimer = 5.0;
        break;
      case 'earthquake':
        this.applyDirectDamage(caster, target, 15, 1.9, true, who);
        target.knockdownTimer = Math.max(target.knockdownTimer, 0.65);
        this.shakeIntensity = 0.85;
        break;
      case 'speed_burst':
        caster.speedTimer = 5.0;
        break;
      case 'counter_master':
        caster.counterTimer = 6.0;
        break;
    }
  }

  private applyDirectDamage(
    attacker: FighterActorState,
    defender: FighterActorState,
    rawDmg: number,
    knockback: number,
    heavy: boolean,
    attackerWho: 'player' | 'opponent',
  ): void {
    let dmg = rawDmg;
    if (defender.shieldTimer > 0) dmg *= 0.35;
    if (attacker.rageTimer > 0) dmg *= 1.6;
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.x += attacker.facing * knockback;
    defender.hitstun = Math.max(defender.hitstun, heavy ? 0.42 : 0.24);
    defender.attackKind = null;
    attacker.combo++;
    attacker.comboDecayTimer = 1.9;

    if (attackerWho === 'player') {
      this.stats.damageDealt += dmg;
      this.stats.hitsLanded++;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, attacker.combo);
    } else {
      this.stats.damageTaken += dmg;
    }

    if (heavy) {
      this.hitstopTimer = 0.055;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
      this.setAnim(defender, 'knockback', true);
    } else {
      this.setAnim(defender, 'hit', true);
    }
    this.events.push({
      type: 'hit',
      attacker: attackerWho,
      heavy,
      x: defender.x,
      y: defender.y + 1.25,
      value: Math.round(dmg),
    });
  }

  private updateActor(
    actor: FighterActorState,
    other: FighterActorState,
    input: CombatInput,
    dt: number,
    who: 'player' | 'opponent',
  ): void {
    actor.skillCooldown = Math.max(0, actor.skillCooldown - dt);
    actor.freezeTimer = Math.max(0, actor.freezeTimer - dt);
    actor.shieldTimer = Math.max(0, actor.shieldTimer - dt);
    actor.rageTimer = Math.max(0, actor.rageTimer - dt);
    actor.speedTimer = Math.max(0, actor.speedTimer - dt);
    actor.counterTimer = Math.max(0, actor.counterTimer - dt);

    if (actor.comboDecayTimer > 0) {
      actor.comboDecayTimer -= dt;
      if (actor.comboDecayTimer <= 0) actor.combo = 0;
    }

    // Vertical physics (jumps)
    if (actor.y > 0 || actor.vy !== 0) {
      actor.y += actor.vy * dt;
      actor.vy -= GRAVITY * dt;
      if (actor.y <= 0) {
        actor.y = 0;
        actor.vy = 0;
        if (actor.anim === 'jump') this.setAnim(actor, 'idle');
      }
    }

    if (actor.freezeTimer > 0) {
      actor.blocking = false;
      return;
    }

    if (actor.knockdownTimer > 0) {
      actor.knockdownTimer -= dt;
      this.setAnim(actor, actor.knockdownTimer > 0.25 ? 'knockdown' : 'recovery');
      return;
    }

    if (actor.hitstun > 0) {
      actor.hitstun -= dt;
      actor.blocking = false;
      if (actor.hitstun <= 0) this.setAnim(actor, 'idle');
      return;
    }

    if (actor.dodgeTimer > 0) {
      actor.dodgeTimer -= dt;
      actor.x += actor.dodgeDir * 6.8 * dt;
      if (actor.dodgeTimer <= 0) this.setAnim(actor, 'idle');
      return;
    }

    // Skill activation has priority when idle/moving/blocking
    if (input.skill && actor.skillCooldown <= 0 && !actor.attackKind) {
      this.applySkill(actor, other, who);
      return;
    }

    // Ongoing attack execution & real hitbox detection
    if (actor.attackKind) {
      const spec = ATTACK_SPECS[actor.attackKind];
      const speedMult = actor.speedTimer > 0 ? 1.45 : 1.0;
      actor.attackElapsed += dt * speedMult;

      if (!actor.attackHitDone && actor.attackElapsed >= spec.hitStart && actor.attackElapsed <= spec.hitEnd) {
        const dist = Math.abs(actor.x - other.x);
        const yDiff = Math.abs(actor.y - other.y);
        if (dist <= spec.range && yDiff <= 1.25 && other.dodgeTimer <= 0) {
          actor.attackHitDone = true;

          // Counter Master auto-counter check!
          if (other.counterTimer > 0) {
            other.counterTimer = 0;
            this.pushCallout('COUNTER!');
            this.events.push({ type: 'counter', attacker: who === 'player' ? 'opponent' : 'player', x: actor.x, y: 1.2 });
            this.applyDirectDamage(other, actor, 14, 1.5, true, who === 'player' ? 'opponent' : 'player');
            return;
          }

          const strengthFactor = 0.78 + actor.profile.strength / 260;
          const defenceFactor = 0.8 + other.profile.defence / 340;
          let dmg = (spec.damage * strengthFactor) / defenceFactor;

          if (other.blocking) {
            dmg *= 0.25;
            if (other.shieldTimer > 0) dmg *= 0.35;
            other.hp = Math.max(0, other.hp - dmg);
            other.x += actor.facing * spec.knockback * 0.32;
            if (who === 'opponent') this.stats.blocksLanded++;
            this.events.push({ type: 'block', attacker: who, x: other.x, y: other.y + 1.25 });
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
          } else {
            this.applyDirectDamage(actor, other, dmg, spec.knockback, spec.heavy, who);
            if (spec.heavy && other.hp > 0 && Math.abs(other.x) > ARENA_HALF_WIDTH - 0.5) {
              other.knockdownTimer = 0.75;
              this.events.push({ type: 'knockdown', x: other.x, y: 0.2 });
            }
          }
        }
      }

      if (actor.attackElapsed >= spec.duration) {
        actor.attackKind = null;
        this.setAnim(actor, 'idle');
      }
      return;
    }

    // Start new actions
    actor.blocking = input.block && actor.y === 0;
    if (actor.blocking) {
      this.setAnim(actor, 'block');
      return;
    }

    if (input.dodge && actor.y === 0) {
      actor.dodgeTimer = 0.32;
      actor.dodgeDir = input.moveX !== 0 ? Math.sign(input.moveX) : -actor.facing;
      this.setAnim(actor, 'dodge', true);
      if (who === 'player') this.stats.dodgesUsed++;
      this.events.push({ type: 'dodge', x: actor.x, y: 0.8 });
      return;
    }

    if (input.jump && actor.y === 0) {
      actor.vy = 8.4;
      this.setAnim(actor, 'jump', true);
      this.events.push({ type: 'jump', x: actor.x, y: 0.2 });
    }

    if (input.heavy) {
      const useKick = Math.random() < actor.profile.aiKickBias * 0.45 && who === 'opponent';
      actor.attackKind = useKick ? 'heavyKick' : 'heavyPunch';
      actor.attackElapsed = 0;
      actor.attackDuration = ATTACK_SPECS[actor.attackKind].duration;
      actor.attackHitDone = false;
      this.setAnim(actor, actor.attackKind, true);
      this.events.push({ type: useKick ? 'kick_swing' : 'punch_swing', heavy: true });
      return;
    }

    if (input.kick) {
      actor.attackKind = 'kick';
      actor.attackElapsed = 0;
      actor.attackDuration = ATTACK_SPECS.kick.duration;
      actor.attackHitDone = false;
      this.setAnim(actor, 'kick', true);
      this.events.push({ type: 'kick_swing', heavy: false });
      return;
    }

    if (input.punch) {
      actor.attackKind = 'punch';
      actor.attackElapsed = 0;
      actor.attackDuration = ATTACK_SPECS.punch.duration;
      actor.attackHitDone = false;
      this.setAnim(actor, 'punch', true);
      this.events.push({ type: 'punch_swing', heavy: false });
      return;
    }

    // Horizontal movement
    const baseSpeed = 2.6 + (actor.profile.speed / 100) * 1.6;
    const speed = actor.speedTimer > 0 ? baseSpeed * 1.95 : baseSpeed;
    if (Math.abs(input.moveX) > 0.08) {
      actor.x += Math.sign(input.moveX) * speed * Math.min(1, Math.abs(input.moveX)) * dt;
      if (actor.y === 0) {
        this.setAnim(actor, actor.speedTimer > 0 || Math.abs(input.moveX) > 0.85 ? 'run' : 'walk');
      }
    } else if (actor.y === 0) {
      this.setAnim(actor, 'idle');
    }
  }

  private computeAiInput(dt: number): CombatInput {
    const out: CombatInput = {
      moveX: 0,
      punch: false,
      kick: false,
      heavy: false,
      block: false,
      dodge: false,
      jump: false,
      skill: false,
    };

    const opp = this.opponent;
    const pl = this.player;
    const diffScale = 0.52 + (this.stageIndex / 8) * 0.68; // 0.52 at Fight 01 -> 1.20 at Fight 09
    const dist = Math.abs(opp.x - pl.x);
    const toward = pl.x > opp.x ? 1 : -1;

    // Reactive blocking/dodging against incoming player attacks
    if (pl.attackKind && dist < 2.6 && opp.hitstun <= 0 && !opp.attackKind) {
      const reactRoll = Math.random();
      if (reactRoll < opp.profile.aiBlockRate * diffScale * 0.42) {
        out.block = true;
        return out;
      }
      if (reactRoll < (opp.profile.aiBlockRate + opp.profile.aiDodgeRate) * diffScale * 0.24) {
        out.dodge = true;
        out.moveX = -toward;
        return out;
      }
    }

    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0) {
      this.aiDecisionTimer = Math.max(0.16, 0.54 - this.stageIndex * 0.038);
      this.aiWantBlock = false;

      if (dist > 2.2) {
        this.aiDesiredMove = toward * (0.75 + Math.min(0.25, this.stageIndex * 0.03));
      } else if (dist < 1.2) {
        this.aiDesiredMove = Math.random() < 0.35 ? -toward * 0.7 : 0;
      } else {
        this.aiDesiredMove = Math.random() < 0.45 ? toward * 0.55 : 0;
      }

      // Trigger opponent active skill smartly
      if (opp.skillCooldown <= 0 && Math.random() < 0.16 + this.stageIndex * 0.025) {
        if (opp.powerId === 'health_boost' && opp.hp < 68) out.skill = true;
        else if (opp.powerId === 'iron_shield' || opp.powerId === 'rage_mode' || opp.powerId === 'speed_burst' || opp.powerId === 'counter_master') out.skill = true;
        else if (dist < 4.2) out.skill = true;
      }

      // Choose attack when in range
      if (!out.skill && dist <= 2.35 && Math.random() < opp.profile.aiAggression * diffScale * 0.85) {
        const r = Math.random();
        if (r < opp.profile.aiHeavyBias * 0.65) out.heavy = true;
        else if (r < opp.profile.aiKickBias + 0.22) out.kick = true;
        else out.punch = true;
      } else if (Math.random() < 0.18 * diffScale && dist < 2.2) {
        this.aiWantBlock = true;
      }
    }

    out.moveX = this.aiDesiredMove;
    out.block = this.aiWantBlock;
    return out;
  }
}
