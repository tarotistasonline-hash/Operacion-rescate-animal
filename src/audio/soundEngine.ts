class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private muted = false;
  private musicActive = false;
  private musicTimer: number | null = null;
  private ambientLfo: OscillatorNode | null = null;
  private ambientNoiseSource: AudioBufferSourceNode | null = null;
  private ambientNoiseGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private barIndex = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicMasterGain && this.ctx) {
      this.musicMasterGain = this.ctx.createGain();
      this.musicMasterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
      this.musicMasterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink/brown-tinted noise for organic jungle wind and leaves
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.8;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private connectWithPan(
    ctx: AudioContext,
    node: AudioNode,
    destination: AudioNode,
    pan: number
  ) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ctx.currentTime);
      node.connect(panner);
      panner.connect(destination);
    } else {
      node.connect(destination);
    }
  }

  private scheduleJungleBird(ctx: AudioContext, dest: AudioNode, delaySec: number) {
    const start = ctx.currentTime + delaySec;
    const pan = (Math.random() - 0.5) * 1.4;
    const style = Math.floor(Math.random() * 3);

    if (style === 0) {
      // Melodic tropical double-chirp ("pi-pii!")
      const base = 1850 + Math.random() * 650;
      [0, 0.12].forEach((offset, idx) => {
        const t = start + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const f0 = base * (idx === 0 ? 1 : 1.12);
        const f1 = f0 * (1.28 + Math.random() * 0.16);
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f1, t + 0.055);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.94, t + 0.095);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.024, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

        this.connectWithPan(ctx, gain, dest, pan);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.11);
      });
    } else if (style === 1) {
      // Gentle jungle songbird 3-note trill
      const notes = [2200, 2680, 2450].map((n) => n * (0.9 + Math.random() * 0.25));
      notes.forEach((freq, idx) => {
        const t = start + idx * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.linearRampToValueAtTime(freq * 1.09, t + 0.06);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.02, t + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

        this.connectWithPan(ctx, gain, dest, pan);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.082);
      });
    } else {
      // Soft rainforest flute-bird whistle with downward slide
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const fStart = 1500 + Math.random() * 450;
      osc.frequency.setValueAtTime(fStart, start);
      osc.frequency.linearRampToValueAtTime(fStart * 1.24, start + 0.08);
      osc.frequency.exponentialRampToValueAtTime(fStart * 0.86, start + 0.22);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.018, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.23);

      this.connectWithPan(ctx, gain, dest, pan);
      osc.connect(gain);
      osc.start(start);
      osc.stop(start + 0.24);
    }
  }

  private scheduleJungleCricket(ctx: AudioContext, dest: AudioNode, delaySec: number) {
    const start = ctx.currentTime + delaySec;
    const pan = (Math.random() > 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.45);
    const carrierFreq = 4150 + Math.random() * 550;
    const pulses = 3 + Math.floor(Math.random() * 2);

    // Classic cricket stridulation: rapid high-frequency chirping pulses
    for (let p = 0; p < pulses; p++) {
      const pulseStart = start + p * 0.044;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(carrierFreq, pulseStart);
      osc.frequency.linearRampToValueAtTime(carrierFreq * 1.03, pulseStart + 0.025);

      gain.gain.setValueAtTime(0.0001, pulseStart);
      gain.gain.linearRampToValueAtTime(0.013, pulseStart + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, pulseStart + 0.032);

      this.connectWithPan(ctx, gain, dest, pan);
      osc.connect(gain);
      osc.start(pulseStart);
      osc.stop(pulseStart + 0.036);
    }
  }

  private startJungleCanopyNoise(ctx: AudioContext) {
    if (!this.musicMasterGain) return;
    if (this.ambientNoiseSource) return;

    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);
    source.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(480, ctx.currentTime);
    bandpass.Q.setValueAtTime(0.7, ctx.currentTime);

    // Subtle slow breeze LFO modulating canopy rustle pitch
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.18, ctx.currentTime);
    lfoGain.gain.setValueAtTime(140, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 1.4);

    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.musicMasterGain);

    source.start();
    lfo.start();

    this.ambientNoiseSource = source;
    this.ambientNoiseGain = gain;
    this.ambientLfo = lfo;
  }

  private stopJungleCanopyNoise() {
    if (this.ambientLfo) {
      try {
        this.ambientLfo.stop();
        this.ambientLfo.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      this.ambientLfo = null;
    }
    if (this.ambientNoiseSource) {
      try {
        this.ambientNoiseSource.stop();
        this.ambientNoiseSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.ambientNoiseSource = null;
    }
    if (this.ambientNoiseGain) {
      try {
        this.ambientNoiseGain.disconnect();
      } catch {
        // Ignore
      }
      this.ambientNoiseGain = null;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.musicMasterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(muted ? 0 : 0.85, now);
    }
    if (muted) {
      this.stopBackgroundMusic();
    } else {
      this.startBackgroundMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicPlaying(): boolean {
    return this.musicActive && !this.muted;
  }

  public startBackgroundMusic() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicActive) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }

    this.musicActive = true;
    this.startJungleCanopyNoise(ctx);

    // Warm 4-bar sanctuary progression: Am7 -> Fmaj7 -> Cmaj7 -> G6
    const progression = [
      {
        pad: [220.0, 261.63, 329.63, 392.0],
        melody: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25],
      },
      {
        pad: [174.61, 220.0, 261.63, 329.63],
        melody: [440.0, 523.25, 659.25, 587.33, 523.25, 440.0],
      },
      {
        pad: [130.81, 261.63, 329.63, 392.0],
        melody: [523.25, 587.33, 659.25, 783.99, 880.0, 783.99],
      },
      {
        pad: [196.0, 246.94, 293.66, 329.63],
        melody: [587.33, 659.25, 783.99, 659.25, 587.33, 493.88],
      },
    ];

    const scheduleBar = () => {
      if (!this.musicActive || this.muted) return;
      const activeCtx = this.ensureContext();
      if (!activeCtx || !this.musicMasterGain) return;

      if (activeCtx.state === 'suspended') {
        activeCtx
          .resume()
          .then(() => {
            if (this.musicActive && !this.muted && this.musicTimer === null) {
              scheduleBar();
            }
          })
          .catch(() => {});
        return;
      }

      if (!this.ambientNoiseSource) {
        this.startJungleCanopyNoise(activeCtx);
      }

      const bar = progression[this.barIndex % progression.length];
      this.barIndex = (this.barIndex + 1) % progression.length;

      const now = activeCtx.currentTime;
      const barDuration = 3.6;

      // Low-pass filter keeps background music gentle and warm under SFX & wildlife
      const filter = activeCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1050, now);
      filter.connect(this.musicMasterGain);

      // Soft forest pad chord
      bar.pad.forEach((freq, idx) => {
        const osc = activeCtx.createOscillator();
        const gain = activeCtx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.028 : 0.015, now + 0.45);
        gain.gain.setValueAtTime(idx === 0 ? 0.024 : 0.013, now + barDuration - 0.7);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + barDuration);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(now);
        osc.stop(now + barDuration + 0.05);
      });

      // Gentle pentatonic kalimba/flute notes across the bar
      const stepSec = barDuration / bar.melody.length;
      bar.melody.forEach((noteFreq, i) => {
        const start = now + i * stepSec;
        const osc = activeCtx.createOscillator();
        const gain = activeCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(noteFreq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.022, start + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + stepSec * 0.92);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(start);
        osc.stop(start + stepSec);
      });

      // Organic jungle birds & crickets layered over the music
      this.scheduleJungleBird(activeCtx, this.musicMasterGain, 0.25 + Math.random() * 0.7);
      this.scheduleJungleBird(activeCtx, this.musicMasterGain, 1.85 + Math.random() * 0.9);
      this.scheduleJungleCricket(activeCtx, this.musicMasterGain, 0.55 + Math.random() * 0.5);
      this.scheduleJungleCricket(activeCtx, this.musicMasterGain, 1.55 + Math.random() * 0.55);
      this.scheduleJungleCricket(activeCtx, this.musicMasterGain, 2.55 + Math.random() * 0.6);

      this.musicTimer = window.setTimeout(scheduleBar, Math.round((barDuration - 0.1) * 1000));
    };

    scheduleBar();
  }

  public stopBackgroundMusic() {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopJungleCanopyNoise();
  }

  public playShieldBlock(perfect = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = perfect ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(perfect ? 660 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(perfect ? 1180 : 180, now + (perfect ? 0.16 : 0.11));

    gain.gain.setValueAtTime(perfect ? 0.18 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (perfect ? 0.18 : 0.12));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPoacherShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playRescueChime(combo = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 523.25 * Math.pow(1.06, Math.min(combo - 1, 6));

    [1, 1.25, 1.5].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = now + idx * 0.055;
      osc.frequency.setValueAtTime(baseFreq * ratio, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  public playPickupAnimal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.13);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWhistle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.linearRampToValueAtTime(1240, now + 0.08);
    osc.frequency.linearRampToValueAtTime(880, now + 0.22);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playPepperSpray() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const length = Math.floor(ctx.sampleRate * 0.34);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2500, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.32);
    filter.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.34);
  }

  public playRubberBullet() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.11);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playNetThrow() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft rope whoosh + snare catch
    const length = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
    filter.Q.setValueAtTime(1.4, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.13, now + 0.04);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.22);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    oGain.gain.setValueAtTime(0.08, now + 0.04);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now + 0.04);
    osc.stop(now + 0.17);
  }

  public playPoacherStunned() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Distinct stun impact + descending dizzy chime
    [520, 390, 260].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.1);
      gain.gain.setValueAtTime(idx === 0 ? 0.08 : 0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playAnimalHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.26);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playTrapDisarm() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [520, 780].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  public playApprehend(eliminated = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (eliminated) {
      // Neutralized poacher: punchy disarm thud + heroic sting
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'sawtooth';
      thud.frequency.setValueAtTime(190, now);
      thud.frequency.exponentialRampToValueAtTime(55, now + 0.16);
      thudGain.gain.setValueAtTime(0.15, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.18);

      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + 0.06 + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    }

    // Detained poacher: crisp metallic handcuff "click-clack!" + justice ranger fanfare
    [0, 0.065].forEach((offset, idx) => {
      const t = now + offset;
      const metal = ctx.createOscillator();
      const metalGain = ctx.createGain();
      metal.type = 'square';
      metal.frequency.setValueAtTime(idx === 0 ? 2200 : 2850, t);
      metal.frequency.exponentialRampToValueAtTime(idx === 0 ? 1150 : 1480, t + 0.035);
      metalGain.gain.setValueAtTime(0.11, t);
      metalGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      metal.connect(metalGain);
      metalGain.connect(ctx.destination);
      metal.start(t);
      metal.stop(t + 0.05);
    });

    // Bright ranger justice triad (G4 -> B4 -> D5 -> G5)
    [392.0, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + 0.12 + idx * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playPolicePickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Friendly brief patrol chirp + upbeat confirmation chord
    const siren = ctx.createOscillator();
    const sirenGain = ctx.createGain();
    siren.type = 'sine';
    siren.frequency.setValueAtTime(660, now);
    siren.frequency.linearRampToValueAtTime(920, now + 0.11);
    siren.frequency.linearRampToValueAtTime(680, now + 0.22);
    sirenGain.gain.setValueAtTime(0.09, now);
    sirenGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    siren.connect(sirenGain);
    sirenGain.connect(ctx.destination);
    siren.start(now);
    siren.stop(now + 0.25);

    const notes = [587.33, 783.99, 987.77];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + 0.18 + idx * 0.07;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.21);
    });
  }

  public playWaveComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.34);
    });
  }

  public playAnimalSound(species: string) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (species === 'tucan') {
      // Toucan double resonant rainforest call
      [0, 0.11].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 960 : 1180, t);
        osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 1320 : 820, t + 0.085);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
      });
    } else if (species === 'colibri') {
      // Hummingbird shimmering fast trill
      [0, 0.05, 0.1].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2400 + idx * 320, t);
        osc.frequency.linearRampToValueAtTime(3100 + idx * 200, t + 0.04);
        gain.gain.setValueAtTime(0.085, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.055);
      });
    } else if (species === 'lechuza') {
      // Gentle two-note owl hoot ("hu-huuu")
      [
        { offset: 0, dur: 0.1, freq: 620 },
        { offset: 0.14, dur: 0.24, freq: 540 },
      ].forEach(({ offset, dur, freq }) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.linearRampToValueAtTime(freq * 0.9, t + dur);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    } else if (species === 'flamenco') {
      // Flamingo melodic nasal call
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.linearRampToValueAtTime(840, now + 0.08);
      osc.frequency.linearRampToValueAtTime(580, now + 0.21);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (species === 'jaguar' || species === 'puma') {
      // Warm friendly feline purr-roar
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(species === 'jaguar' ? 165 : 195, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.26);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    } else if (species === 'zorro') {
      // Playful fox double-yip
      [0, 0.1].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 740 : 880, t);
        osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 1120 : 660, t + 0.08);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.1);
      });
    } else if (species === 'oso_anteojos') {
      // Friendly deep bear hum
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(185, now + 0.1);
      osc.frequency.linearRampToValueAtTime(130, now + 0.25);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (species === 'carpincho') {
      // Cute capybara whistle-chirp
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1080, now);
      osc.frequency.exponentialRampToValueAtTime(1520, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (species === 'tortuga') {
      // Gentle sanctuary water-bell chime
      [523.25, 783.99].forEach((freq, idx) => {
        const t = now + idx * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.23);
      });
    } else {
      // Tender fawn (cervatillo) bleat
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.linearRampToValueAtTime(790, now + 0.09);
      osc.frequency.linearRampToValueAtTime(610, now + 0.22);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  public playRescueCheer() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Joyful sanctuary rescue sparkle arpeggio (C5 -> E5 -> G5 -> B5 -> C6)
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 4 ? 'sine' : 'triangle';
      const start = now + i * 0.048;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playPoacherEliminatedTriumph() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const triumphantNotes = [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760];
    triumphantNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      const start = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.52);
    });
  }
}

export const soundEngine = new SoundEngine();
