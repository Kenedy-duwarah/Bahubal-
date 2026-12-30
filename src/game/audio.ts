import type { ArenaDefinition, AudioSettings, PowerId } from './types';

type MusicMood = 'loading' | 'menu' | 'combat' | 'champion';

class BahubalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private droneOscs: OscillatorNode[] = [];
  private ambienceNodes: AudioNode[] = [];
  private currentMood: MusicMood = 'loading';
  private settings: AudioSettings = {
    musicVolume: 0.45,
    sfxVolume: 0.72,
    muted: false,
  };
  private beatStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.musicGain);
      this.masterGain.connect(this.ctx.destination);
      this.applySettings();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.musicTimer) {
      this.startMusicLoop();
    }
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applySettings();
  }

  private applySettings(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : 1, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.55, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.85, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(0.28, now, 0.1);
  }

  public setMood(mood: MusicMood): void {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    this.beatStep = 0;
    this.restartDrone();
  }

  private restartDrone(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // noop
      }
    }
    this.droneOscs = [];

    const rootFreq =
      this.currentMood === 'combat' ? 110 : this.currentMood === 'champion' ? 146.83 : 98;
    const fifthFreq = rootFreq * 1.498;
    const ratios = [rootFreq, fifthFreq];

    for (const freq of ratios) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.value = this.currentMood === 'combat' ? 280 : 190;
      g.gain.value = 0.035;
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      osc.start();
      this.droneOscs.push(osc);
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.restartDrone();
    this.musicTimer = window.setInterval(() => {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || !this.musicGain || this.settings.muted) return;
      const now = ctx.currentTime;
      const step = this.beatStep % 16;

      if (this.currentMood === 'combat') {
        // Driving Indian dhol-inspired pulse
        if (step % 4 === 0 || step === 10 || step === 14) {
          this.playDrumHit(now, 88, 36, 0.22, step % 4 === 0 ? 0.22 : 0.14);
        }
        if (step % 2 === 1) {
          this.playDrumHit(now, 240, 145, 0.08, 0.06);
        }
        if (step % 8 === 0) {
          this.playPluck(now, [220, 261.63, 293.66, 329.63][(this.beatStep >> 3) % 4], 0.08, 0.4);
        }
      } else if (this.currentMood === 'champion') {
        if (step % 4 === 0) this.playDrumHit(now, 110, 52, 0.28, 0.18);
        const notes = [293.66, 369.99, 440, 587.33];
        if (step % 2 === 0) {
          this.playPluck(now, notes[(step >> 1) % notes.length], 0.12, 0.45);
        }
      } else {
        // Calm heroic atmospheric pulse
        if (step === 0 || step === 8) {
          this.playDrumHit(now, 74, 34, 0.34, 0.12);
        }
        const scale = [196, 220, 261.63, 293.66, 329.63];
        if (step === 0 || step === 6 || step === 12) {
          this.playPluck(now, scale[(this.beatStep + step) % scale.length], 0.065, 0.8);
        }
      }
      this.beatStep++;
    }, 185);
  }

  private playDrumHit(
    time: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), time + duration);
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playPluck(time: number, freq: number, volume: number, duration: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4, time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, time + duration);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(volume, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  public startArenaAmbience(type: ArenaDefinition['ambienceType'] | null): void {
    for (const node of this.ambienceNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // noop
      }
    }
    this.ambienceNodes = [];
    if (!type) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain) return;

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (type === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
      gain.gain.value = 0.24;
    } else if (type === 'factory' || type === 'club') {
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      gain.gain.value = 0.18;
    } else if (type === 'temple' || type === 'palace') {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      gain.gain.value = 0.1;
    } else if (type === 'colosseum') {
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.55;
      gain.gain.value = 0.14;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 600;
      filter.Q.value = 0.4;
      gain.gain.value = 0.1;
    }

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambienceGain);
    noise.start();
    this.ambienceNodes.push(noise, filter, gain);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    source.start();
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'triangle',
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playUiClick(): void {
    this.playTone(620, 420, 0.06, 0.14, 'triangle');
  }

  public playCharacterSwitch(): void {
    this.playTone(320, 520, 0.09, 0.16, 'triangle');
  }

  public playPose(): void {
    this.playNoiseBurst(0.14, 900, 0.15, 'highpass');
    this.playTone(180, 310, 0.12, 0.12, 'sawtooth');
  }

  public playSelectConfirm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(293.66, 293.66, 0.18, 0.2, 'triangle');
    setTimeout(() => this.playTone(440, 440, 0.22, 0.22, 'triangle'), 70);
    setTimeout(() => this.playTone(587.33, 587.33, 0.36, 0.24, 'triangle'), 150);
  }

  public playPunch(heavy = false): void {
    this.playNoiseBurst(heavy ? 0.2 : 0.1, heavy ? 520 : 980, heavy ? 0.36 : 0.22, 'lowpass');
    this.playTone(heavy ? 150 : 210, heavy ? 42 : 70, heavy ? 0.18 : 0.1, heavy ? 0.4 : 0.24, 'sine');
  }

  public playKick(heavy = false): void {
    this.playNoiseBurst(heavy ? 0.24 : 0.14, heavy ? 460 : 760, heavy ? 0.42 : 0.28, 'bandpass');
    this.playTone(heavy ? 128 : 170, heavy ? 36 : 58, heavy ? 0.22 : 0.13, heavy ? 0.44 : 0.28, 'sine');
  }

  public playWhoosh(): void {
    this.playNoiseBurst(0.12, 1300, 0.12, 'bandpass');
  }

  public playBlock(): void {
    this.playTone(480, 220, 0.08, 0.22, 'square');
    this.playNoiseBurst(0.08, 2200, 0.18, 'highpass');
  }

  public playDodge(): void {
    this.playNoiseBurst(0.16, 1700, 0.18, 'bandpass');
    this.playTone(400, 180, 0.14, 0.12, 'sine');
  }

  public playJump(): void {
    this.playTone(160, 360, 0.13, 0.14, 'triangle');
  }

  public playKnockdown(): void {
    this.playTone(110, 28, 0.38, 0.48, 'sine');
    this.playNoiseBurst(0.32, 320, 0.36, 'lowpass');
  }

  public playCountdownTick(finalFight = false): void {
    if (finalFight) {
      this.playTone(587.33, 440, 0.42, 0.32, 'sawtooth');
      this.playTone(293.66, 220, 0.5, 0.35, 'triangle');
      this.playNoiseBurst(0.28, 1200, 0.2, 'bandpass');
    } else {
      this.playTone(440, 390, 0.14, 0.22, 'triangle');
    }
  }

  public playSkill(id: PowerId): void {
    switch (id) {
      case 'mega_bomb':
        this.playTone(150, 28, 0.55, 0.5, 'sawtooth');
        this.playNoiseBurst(0.55, 420, 0.48, 'lowpass');
        break;
      case 'freeze':
        this.playTone(1480, 620, 0.38, 0.26, 'sine');
        this.playNoiseBurst(0.28, 3200, 0.22, 'highpass');
        break;
      case 'thunder':
        this.playNoiseBurst(0.36, 2400, 0.44, 'bandpass');
        this.playTone(880, 90, 0.34, 0.32, 'sawtooth');
        break;
      case 'shadow_dash':
        this.playNoiseBurst(0.26, 1900, 0.28, 'bandpass');
        this.playTone(520, 140, 0.22, 0.2, 'triangle');
        break;
      case 'iron_shield':
        this.playTone(300, 600, 0.26, 0.24, 'square');
        this.playTone(180, 360, 0.3, 0.2, 'triangle');
        break;
      case 'health_boost':
        this.playTone(392, 587.33, 0.26, 0.24, 'sine');
        setTimeout(() => this.playTone(523.25, 783.99, 0.32, 0.24, 'sine'), 110);
        break;
      case 'rage_mode':
        this.playTone(140, 320, 0.4, 0.36, 'sawtooth');
        this.playNoiseBurst(0.3, 700, 0.25, 'lowpass');
        break;
      case 'earthquake':
        this.playTone(92, 24, 0.62, 0.52, 'triangle');
        this.playNoiseBurst(0.58, 220, 0.46, 'lowpass');
        break;
      case 'speed_burst':
        this.playTone(340, 980, 0.24, 0.24, 'triangle');
        this.playNoiseBurst(0.2, 2200, 0.18, 'highpass');
        break;
      case 'counter_master':
        this.playTone(720, 1080, 0.18, 0.26, 'triangle');
        break;
    }
  }

  public playVictory(): void {
    [293.66, 369.99, 440, 587.33].forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.34, 0.26, 'triangle'), idx * 110);
    });
  }

  public playDefeat(): void {
    [261.63, 220, 174.61].forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 0.96, 0.42, 0.24, 'sawtooth'), idx * 180);
    });
  }

  public playChampionFanfare(): void {
    [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n, 0.55, 0.24, 'triangle'), idx * 130);
    });
    this.playNoiseBurst(0.45, 900, 0.2, 'bandpass');
  }

  public playEntranceHorn(): void {
    this.playTone(146.83, 146.83, 0.6, 0.24, 'sawtooth');
    setTimeout(() => this.playTone(220, 220, 0.75, 0.2, 'sawtooth'), 220);
  }
}

export const audioEngine = new BahubalAudioEngine();
