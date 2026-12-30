/**
 * Procedural Web Audio synthesizer for Winkelpfad.
 * Generates a calm, serene pentatonic ambient soundtrack (kalimba + warm pad + delicate shimmer)
 * plus crisp tactile sound effects and a joyful level-complete bonus fanfare.
 */

const PENTATONIC_HZ = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
];

const CHORD_PROGRESSIONS: number[][] = [
  [130.81, 196.00, 246.94, 329.63], // Cmaj7
  [110.00, 164.81, 196.00, 293.66], // Am7add11
  [174.61, 220.00, 261.63, 329.63], // Fmaj7
  [146.83, 220.00, 261.63, 392.00], // Dm11
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private chordIndex = 0;
  private noteCounter = 0;
  private unlocked = false;
  private padOscs: OscillatorNode[] = [];

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const target = muted ? 0 : 0.72;
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Must be called from a user gesture to unlock AudioContext cleanly. */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.28;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;

      // Soft warm stereo-feel delay bus for ambient shimmer
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.38;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.34;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1800;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.musicGain.connect(this.masterGain);
      this.musicGain.connect(this.delayNode);
      this.sfxGain.connect(this.masterGain);
      this.sfxGain.connect(this.delayNode);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked) {
      this.unlocked = true;
      this.startAmbientLoop();
    }
  }

  private startAmbientLoop(): void {
    if (this.musicTimer !== null || !this.ctx) return;
    this.playChordPad();
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.noteCounter % 8 === 0) {
        this.playChordPad();
      }
      // Gentle sparse kalimba melody
      if (Math.random() < 0.72) {
        const idx = Math.floor(Math.random() * PENTATONIC_HZ.length);
        const hz = PENTATONIC_HZ[idx];
        this.playKalimbaNote(hz, 0.14 + Math.random() * 0.08, 2.6);
      }
      if (Math.random() < 0.28) {
        const idx2 = 5 + Math.floor(Math.random() * 5);
        window.setTimeout(() => {
          this.playKalimbaNote(PENTATONIC_HZ[idx2] * 0.5, 0.1, 3.0);
        }, 320);
      }
      this.noteCounter++;
    }, 950);
  }

  private playChordPad(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const chord = CHORD_PROGRESSIONS[this.chordIndex % CHORD_PROGRESSIONS.length];
    this.chordIndex++;

    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 6;

      filter.type = 'lowpass';
      filter.frequency.value = 620;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 1.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 7.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 7.6);
      this.padOscs.push(osc);
      osc.onended = () => {
        const i = this.padOscs.indexOf(osc);
        if (i >= 0) this.padOscs.splice(i, 1);
      };
    }
  }

  private playKalimbaNote(freq: number, volume = 0.2, duration = 1.6): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(volume * 0.22, now);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.35);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.musicGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration * 0.4 + 0.05);
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  public playStep(isShadow = false): void {
    const base = isShadow ? 185 : 290 + Math.random() * 40;
    this.tone(base, base * 0.65, 0.09, 0.14, 'triangle');
  }

  public playLand(): void {
    this.tone(175, 72, 0.18, 0.3, 'triangle');
    this.tone(350, 260, 0.12, 0.1, 'sine', 0.02);
  }

  public playRotate(): void {
    this.tone(190, 125, 0.14, 0.28, 'triangle');
    this.tone(392, 523.25, 0.24, 0.15, 'sine', 0.05);
  }

  public playSlide(): void {
    this.tone(240, 320, 0.16, 0.2, 'triangle');
    this.tone(480, 360, 0.2, 0.1, 'sine', 0.04);
  }

  public playButton(active: boolean): void {
    if (active) {
      this.tone(330, 495, 0.16, 0.25, 'triangle');
      this.tone(659.25, 783.99, 0.28, 0.16, 'sine', 0.06);
    } else {
      this.tone(330, 220, 0.16, 0.16, 'triangle');
    }
  }

  public playBoxPush(): void {
    this.tone(135, 92, 0.16, 0.28, 'triangle');
    this.tone(210, 160, 0.1, 0.1, 'sine', 0.02);
  }

  public playShadowBump(): void {
    this.tone(120, 88, 0.1, 0.14, 'sine');
  }

  public playJewel(index: number): void {
    const scale = [523.25, 659.25, 783.99, 1046.5];
    const base = scale[index % scale.length];
    this.tone(base, base, 0.65, 0.28, 'sine');
    this.tone(base * 1.5, base * 1.5, 0.55, 0.18, 'triangle', 0.07);
    this.tone(base * 2, base * 2, 0.45, 0.12, 'sine', 0.14);
  }

  public playPortalOpen(): void {
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.005, 0.9, 0.2, 'sine', i * 0.09);
    });
  }

  public playTeleporter(): void {
    const arp = [440, 554.37, 659.25, 880, 1108.73];
    arp.forEach((n, i) => {
      this.tone(n, n * 1.05, 0.22, 0.14, 'sine', i * 0.035);
    });
    // Arrival sparkle
    [880, 659.25, 523.25].forEach((n, i) => {
      this.tone(n, n, 0.28, 0.14, 'triangle', 0.28 + i * 0.045);
    });
  }

  public playDimensionShift(toAlt: boolean): void {
    if (toAlt) {
      this.tone(246.94, 493.88, 0.48, 0.2, 'sine');
      this.tone(369.99, 739.99, 0.52, 0.15, 'triangle', 0.06);
    } else {
      this.tone(493.88, 246.94, 0.48, 0.2, 'sine');
      this.tone(329.63, 261.63, 0.45, 0.15, 'triangle', 0.06);
    }
  }

  public playIllusionLock(): void {
    this.tone(659.25, 659.25, 0.5, 0.16, 'sine');
    this.tone(987.77, 987.77, 0.55, 0.11, 'sine', 0.05);
  }

  public playEasterEgg(): void {
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.65, 0.18, 'triangle', i * 0.07);
    });
  }

  /** Joyful harmonic bonus fanfare on completing a level! */
  public playLevelComplete(): void {
    const chord = [
      { f: 523.25, d: 0.0, len: 1.1 },
      { f: 659.25, d: 0.09, len: 1.1 },
      { f: 783.99, d: 0.18, len: 1.2 },
      { f: 1046.5, d: 0.28, len: 1.5 },
      { f: 987.77, d: 0.45, len: 0.5 },
      { f: 1046.5, d: 0.58, len: 1.8 },
    ];
    for (const c of chord) {
      this.tone(c.f, c.f, c.len, 0.22, 'triangle', c.d);
      this.tone(c.f * 0.5, c.f * 0.5, c.len * 0.9, 0.11, 'sine', c.d);
    }
  }

  public playPortalLocked(): void {
    this.tone(220, 196, 0.22, 0.16, 'sine');
    this.tone(196, 164.81, 0.24, 0.14, 'sine', 0.08);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.padOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    this.padOscs = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
