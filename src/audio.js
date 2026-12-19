/**
 * AmbientAudio — a small procedural soundscape built from detuned sine/triangle
 * voices, slow amplitude tides and filtered noise. No samples, no downloads.
 * Audio is created lazily on the first explicit user action.
 */

const MASTER_LEVEL = 0.26;

const CHORDS = {
  dweller: {
    cutoff: 620,
    voices: [
      { f: 58.27, g: 0.26, rate: 0.046 },
      { f: 87.31, g: 0.21, rate: 0.064 },
      { f: 174.61, g: 0.14, rate: 0.08 },
      { f: 233.08, g: 0.075, rate: 0.096 },
      { f: 349.23, g: 0.042, rate: 0.112 },
    ],
  },
  shadow: {
    cutoff: 560,
    voices: [
      { f: 55.0, g: 0.26, rate: 0.045 },
      { f: 82.41, g: 0.22, rate: 0.061 },
      { f: 164.81, g: 0.15, rate: 0.078 },
      { f: 246.94, g: 0.075, rate: 0.092 },
      { f: 329.63, g: 0.045, rate: 0.11 },
    ],
  },
  slice: {
    cutoff: 680,
    voices: [
      { f: 65.41, g: 0.25, rate: 0.052 },
      { f: 98.0, g: 0.2, rate: 0.07 },
      { f: 196.0, g: 0.14, rate: 0.083 },
      { f: 261.63, g: 0.08, rate: 0.1 },
      { f: 392.0, g: 0.04, rate: 0.125 },
    ],
  },
  double: {
    cutoff: 700,
    voices: [
      { f: 73.42, g: 0.25, rate: 0.058 },
      { f: 110.0, g: 0.2, rate: 0.074 },
      { f: 220.0, g: 0.13, rate: 0.09 },
      { f: 329.63, g: 0.07, rate: 0.104 },
      { f: 440.0, g: 0.035, rate: 0.13 },
    ],
  },
  sphere: {
    cutoff: 600,
    voices: [
      { f: 49.0, g: 0.27, rate: 0.04 },
      { f: 73.42, g: 0.22, rate: 0.055 },
      { f: 146.83, g: 0.15, rate: 0.069 },
      { f: 220.0, g: 0.08, rate: 0.086 },
      { f: 293.66, g: 0.045, rate: 0.102 },
    ],
  },
};

function makeBrownNoise(ctx, seconds = 4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  return buffer;
}

export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.voices = [];
    this.noiseGain = null;
    this.chapterId = 'dweller';
    this.enabled = false;
    this._suspendTimer = 0;
  }

  _ensureContext() {
    if (this.ctx) return true;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;

    try {
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 22;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.25;
      compressor.release.value = 0.9;
      master.connect(compressor);
      compressor.connect(ctx.destination);
      this.master = master;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = (CHORDS[this.chapterId] || CHORDS.dweller).cutoff;
      filter.Q.value = 0.4;
      filter.connect(master);
      this.filter = filter;

      // Voices: each one is a sine fundamental plus a quiet, slightly detuned octave.
      for (let i = 0; i < 5; i += 1) {
        const voiceGain = ctx.createGain();
        voiceGain.gain.value = 0.0001;

        const oscA = ctx.createOscillator();
        oscA.type = 'sine';
        const oscB = ctx.createOscillator();
        oscB.type = 'triangle';
        oscB.detune.value = 5;
        const gainB = ctx.createGain();
        gainB.gain.value = 0.18;

        oscA.connect(voiceGain);
        oscB.connect(gainB);
        gainB.connect(voiceGain);
        voiceGain.connect(filter);

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.06 + i * 0.017;
        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = 0.05;
        lfo.connect(lfoDepth);
        lfoDepth.connect(voiceGain.gain);

        oscA.start();
        oscB.start();
        lfo.start();
        this.voices.push({ oscA, oscB, voiceGain, lfo, lfoDepth });
      }

      // Filtered noise: an almost-silent air current that keeps the pad from sounding static.
      const noise = ctx.createBufferSource();
      noise.buffer = makeBrownNoise(ctx, 5);
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 640;
      band.Q.value = 0.7;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.0001;
      noise.connect(band);
      band.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();
      this.noiseGain = noiseGain;

      this._applyChord(this.chapterId, 0.01, true);
      return true;
    } catch (error) {
      this.ctx = null;
      return false;
    }
  }

  _applyChord(chapterId, smoothing = 0.9, immediate = false) {
    const ctx = this.ctx;
    if (!ctx) return;
    const chord = CHORDS[chapterId] || CHORDS.dweller;
    const now = ctx.currentTime;
    const target = (param, value) => {
      if (immediate) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(value, now);
      } else {
        param.setTargetAtTime(value, now, smoothing);
      }
    };

    target(this.filter.frequency, chord.cutoff);
    chord.voices.forEach((spec, i) => {
      const voice = this.voices[i];
      if (!voice) return;
      target(voice.oscA.frequency, spec.f);
      target(voice.oscB.frequency, spec.f * 2.0);
      target(voice.voiceGain.gain, spec.g);
      target(voice.lfo.frequency, spec.rate);
      target(voice.lfoDepth.gain, spec.g * 0.42);
    });
    if (this.noiseGain) target(this.noiseGain.gain, 0.035);
  }

  setChapter(chapterId) {
    if (!CHORDS[chapterId]) return;
    this.chapterId = chapterId;
    if (this.ctx) this._applyChord(chapterId, 1.1, false);
  }

  async enable() {
    if (!this._ensureContext()) return false;
    clearTimeout(this._suspendTimer);
    try {
      if (this.ctx.state !== 'running') await this.ctx.resume();
    } catch (error) {
      return false;
    }
    this.enabled = true;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(MASTER_LEVEL, now, 0.35);
    return true;
  }

  disable() {
    this.enabled = false;
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.0001, now, 0.16);
    clearTimeout(this._suspendTimer);
    this._suspendTimer = window.setTimeout(() => {
      if (!this.enabled && this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }, 950);
  }

  async toggle() {
    if (this.enabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }
}
