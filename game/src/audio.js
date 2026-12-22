// Synthesized sound: engine hum, drift screech, pickup chime, boost
// whoosh, spin wobble and a finish fanfare. No audio files — everything
// is oscillators and filtered noise, started on the first interaction.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.noiseGain = null;
    this.noiseFilter = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    const engineSub = ctx.createOscillator();
    engineSub.type = 'square';
    engineSub.frequency.value = 35;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engineFilter);
    engineSub.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    engineSub.start();
    this.engineSub = engineSub;

    // Shared noise loop for drift screech and boost whoosh.
    const len = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 1400;
    this.noiseFilter.Q.value = 1.2;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    noise.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  // Called every frame with 0..1 speed, drift and boost flags.
  updateEngine(speedRatio, drifting, boosting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const pitch = 65 + speedRatio * 235 + (boosting ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(pitch, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(pitch / 2, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.055 : 0.015, t, 0.1);
    const noiseLevel = drifting ? 0.11 : boosting ? 0.09 : 0;
    this.noiseGain.gain.setTargetAtTime(noiseLevel, t, 0.05);
    this.noiseFilter.frequency.setTargetAtTime(drifting ? 2100 : 750, t, 0.08);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12);
  }
  pickupChime() {
    this.tone(987, 0.12, 'sine', 0.16);
    this.tone(1318, 0.16, 'sine', 0.16, null, 0.08);
    this.tone(1760, 0.22, 'sine', 0.14, null, 0.16);
  }
  rouletteTick() {
    this.tone(1500, 0.04, 'square', 0.05);
  }
  boostWhoosh() {
    this.tone(320, 0.55, 'sawtooth', 0.07, 980);
  }
  bumpThud() {
    this.tone(120, 0.16, 'sine', 0.22, 55);
  }
  spinWobble() {
    this.tone(900, 0.8, 'triangle', 0.14, 180);
  }
  shieldPop() {
    this.tone(660, 0.25, 'sine', 0.15, 1320);
  }
  springBoing() {
    this.tone(240, 0.4, 'sine', 0.16, 880);
  }
  lapJingle() {
    [784, 988, 1175].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.15, null, i * 0.1));
  }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.tone(f, i === 5 ? 0.7 : 0.22, 'triangle', 0.18, null, i * 0.16));
  }
}
