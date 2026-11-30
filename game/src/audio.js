// Synthesized sound effects: every noise in the game is built from WebAudio
// oscillators and filtered noise at run time. No audio files, no network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._crackleAt = 0;
  }

  /** Browsers only let audio start after a gesture; call from the first click/key. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.32;
  }

  _tone({ freq = 440, to = null, type = 'sine', dur = 0.15, vol = 0.5, at = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise({ dur = 0.12, vol = 0.4, low = 400, high = 2400, at = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (low + high) / 2;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  chop() {
    this._noise({ dur: 0.09, vol: 0.5, low: 300, high: 1400 });
    this._tone({ freq: 130, to: 70, type: 'triangle', dur: 0.1, vol: 0.45 });
  }

  thud() {
    this._tone({ freq: 95, to: 55, type: 'triangle', dur: 0.14, vol: 0.5 });
    this._noise({ dur: 0.08, vol: 0.3, low: 200, high: 700 });
  }

  pickup() {
    this._tone({ freq: 620, to: 880, type: 'sine', dur: 0.09, vol: 0.35 });
  }

  gather() {
    this._tone({ freq: 520, to: 760, type: 'triangle', dur: 0.1, vol: 0.3 });
    this._noise({ dur: 0.06, vol: 0.18, low: 1800, high: 4200 });
  }

  eat() {
    this._tone({ freq: 300, to: 180, type: 'square', dur: 0.07, vol: 0.22 });
    this._tone({ freq: 260, to: 150, type: 'square', dur: 0.07, vol: 0.2, at: 0.09 });
  }

  craft() {
    this._tone({ freq: 523, type: 'sine', dur: 0.12, vol: 0.32 });
    this._tone({ freq: 659, type: 'sine', dur: 0.12, vol: 0.32, at: 0.09 });
    this._tone({ freq: 784, type: 'sine', dur: 0.18, vol: 0.32, at: 0.18 });
  }

  denied() {
    this._tone({ freq: 190, to: 140, type: 'square', dur: 0.14, vol: 0.25 });
  }

  hurt() {
    this._tone({ freq: 220, to: 90, type: 'sawtooth', dur: 0.22, vol: 0.4 });
    this._noise({ dur: 0.15, vol: 0.3, low: 250, high: 900 });
  }

  wolfHit() {
    this._noise({ dur: 0.12, vol: 0.45, low: 500, high: 2200 });
    this._tone({ freq: 180, to: 120, type: 'sawtooth', dur: 0.12, vol: 0.3 });
  }

  growl() {
    this._tone({ freq: 75, to: 58, type: 'sawtooth', dur: 0.7, vol: 0.28 });
    this._tone({ freq: 112, to: 84, type: 'sawtooth', dur: 0.7, vol: 0.18 });
  }

  howl() {
    this._tone({ freq: 420, to: 660, type: 'sine', dur: 0.9, vol: 0.22 });
    this._tone({ freq: 630, to: 840, type: 'sine', dur: 0.7, vol: 0.1, at: 0.25 });
    this._tone({ freq: 660, to: 380, type: 'sine', dur: 0.8, vol: 0.2, at: 0.9 });
  }

  fireWhoosh() {
    this._noise({ dur: 0.5, vol: 0.35, low: 300, high: 1800 });
  }

  beacon() {
    [392, 523, 659, 784].forEach((f, i) =>
      this._tone({ freq: f, type: 'sine', dur: 0.35, vol: 0.3, at: i * 0.14 }));
  }

  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      this._tone({ freq: f, type: 'triangle', dur: 0.4, vol: 0.3, at: i * 0.16 }));
  }

  lose() {
    [330, 262, 196, 131].forEach((f, i) =>
      this._tone({ freq: f, type: 'triangle', dur: 0.5, vol: 0.3, at: i * 0.22 }));
  }

  roll() {
    this._noise({ dur: 0.18, vol: 0.25, low: 400, high: 1600 });
  }

  /** A soft random crackle while a fire burns; call once per frame near fire. */
  crackle(now) {
    if (!this.ctx || this.muted) return;
    if (now - this._crackleAt < 0.24) return;
    this._crackleAt = now;
    if (Math.random() < 0.6) this._noise({ dur: 0.05, vol: 0.12, low: 900, high: 3200 });
  }
}
