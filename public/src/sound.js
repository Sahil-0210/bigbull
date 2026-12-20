// BIGBULL sound effects (synthesized with Web Audio) and the background music loop.
const LS = (() => { try { return window.localStorage; } catch { return null; } })();
const rd = (k, d) => { try { const v = LS && LS.getItem(k); return v == null ? d : v; } catch { return d; } };
const wr = (k, v) => { try { LS && LS.setItem(k, String(v)); } catch { /* ignore */ } };

class Sfx {
  constructor() {
    this.ctx = null;
    const v = parseFloat(rd('br_vol', '0.7'));
    this.volume = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7;
    this.muted = rd('br_mute', '0') === '1';
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.comp = this.ctx.createDynamicsCompressor();
        this.comp.threshold.value = -14;
        this.comp.knee.value = 20;
        this.comp.ratio.value = 6;
        this.comp.attack.value = 0.003;
        this.comp.release.value = 0.2;
        this.master.connect(this.comp);
        this.comp.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this._apply();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { this.ctx = null; }
  }

  _apply() { if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; }
  setVolume(v) {
    v = Number(v);
    this.volume = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : this.volume;
    wr('br_vol', this.volume);
    this._apply();
  }
  toggleMute() {
    this.muted = !this.muted;
    wr('br_mute', this.muted ? '1' : '0');
    this._apply();
    if (this.track) this.music();
    return this.muted;
  }

  // ---- primitives ----
  tone({ f = 440, f2 = null, dur = 0.1, type = 'sine', vol = 0.2, delay = 0, attack = 0.004 }) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.03);
    } catch { /* ignore */ }
  }

  noise({ dur = 0.1, vol = 0.2, delay = 0, filter = 'bandpass', f = 1000, f2 = null, q = 1, attack = 0.004 }) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime + delay;
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const fl = this.ctx.createBiquadFilter();
      fl.type = filter;
      fl.Q.value = q;
      fl.frequency.setValueAtTime(f, t);
      if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(this.master);
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
    } catch { /* ignore */ }
  }

  _n(freq, dur, vol, delay, type = 'triangle') {
    this.tone({ f: freq, dur, vol, delay, type });
  }

  // ---- game sounds ----
  dice() {
    for (let i = 0; i < 9; i++) {
      const d = i * 0.055 + Math.random() * 0.02;
      const v = 0.16 * (1 - i / 12);
      this.noise({ dur: 0.04, vol: v, delay: d, filter: 'bandpass', f: 1800 + Math.random() * 2200, q: 2.5 });
      this.tone({ f: 260 + Math.random() * 200, f2: 140, dur: 0.05, vol: v * 0.7, delay: d, type: 'triangle' });
    }
    this.tone({ f: 190, f2: 110, dur: 0.1, vol: 0.18, delay: 0.52, type: 'triangle' });
    this.noise({ dur: 0.06, vol: 0.12, delay: 0.52, f: 900, q: 1.5 });
  }

  land() {
    const f = 380 + Math.random() * 120;
    this.tone({ f, f2: f * 0.6, dur: 0.045, vol: 0.07, type: 'triangle', attack: 0.002 });
    this.noise({ dur: 0.025, vol: 0.05, f: 1500 + Math.random() * 400, q: 3, attack: 0.001 });
  }

  cash() {
    this.noise({ dur: 0.05, vol: 0.12, f: 3500, q: 2 });
    this.tone({ f: 1318, dur: 0.09, vol: 0.14, type: 'square', delay: 0.05 });
    this.tone({ f: 1760, dur: 0.5, vol: 0.14, type: 'square', delay: 0.14 });
    this.tone({ f: 2637, dur: 0.6, vol: 0.08, type: 'sine', delay: 0.14 });
    this.tone({ f: 3520, dur: 0.4, vol: 0.04, type: 'sine', delay: 0.17 });
  }

  pay() {
    [1568, 1319, 1047, 784].forEach((f, i) => {
      this.tone({ f, dur: 0.14, vol: 0.12, type: 'triangle', delay: i * 0.07 });
      this.noise({ dur: 0.03, vol: 0.05, f: 4000, q: 4, delay: i * 0.07 });
    });
    this.tone({ f: 200, f2: 110, dur: 0.2, vol: 0.1, delay: 0.3 });
  }

  buy() {
    this.tone({ f: 150, f2: 55, dur: 0.14, vol: 0.32, type: 'sine' });
    this.noise({ dur: 0.07, vol: 0.2, f: 700, q: 0.8 });
    this.tone({ f: 988, dur: 0.3, vol: 0.12, delay: 0.1 });
    this.tone({ f: 1319, dur: 0.45, vol: 0.12, delay: 0.19 });
    this.tone({ f: 1976, dur: 0.4, vol: 0.05, delay: 0.19 });
  }

  card() {
    this.noise({ dur: 0.16, vol: 0.14, filter: 'bandpass', f: 800, f2: 5000, q: 0.9, attack: 0.03 });
    this.noise({ dur: 0.04, vol: 0.1, f: 3000, q: 2, delay: 0.14 });
  }

  news() {
    const n = [784, 988, 1175, 1568];
    n.forEach((f, i) => {
      this.tone({ f, dur: 0.16, vol: 0.14, type: 'square', delay: i * 0.1 });
      this.tone({ f: f / 2, dur: 0.16, vol: 0.07, type: 'triangle', delay: i * 0.1 });
    });
    this.tone({ f: 1568, dur: 0.35, vol: 0.12, type: 'square', delay: 0.4 });
    this.tone({ f: 784, dur: 0.35, vol: 0.08, type: 'triangle', delay: 0.4 });
  }

  bell() {
    [[880, 0.3], [1760, 0.12], [2349, 0.07], [3520, 0.04]].forEach(([f, v], i) => {
      this.tone({ f: f * (i === 2 ? 1.003 : 1), dur: 1.4 - i * 0.2, vol: v, type: 'sine', attack: 0.002 });
    });
    this.noise({ dur: 0.03, vol: 0.1, f: 5000, q: 3, attack: 0.001 });
  }

  jail() {
    this.noise({ dur: 0.12, vol: 0.3, filter: 'lowpass', f: 2500, f2: 300, q: 0.7, attack: 0.001 });
    this.tone({ f: 90, f2: 45, dur: 0.3, vol: 0.35, type: 'sine' });
    this.tone({ f: 420, f2: 380, dur: 0.5, vol: 0.12, type: 'square', delay: 0.05 });
    this.tone({ f: 640, f2: 600, dur: 0.45, vol: 0.07, type: 'square', delay: 0.05 });
    this.tone({ f: 130, f2: 100, dur: 0.35, vol: 0.18, type: 'sawtooth', delay: 0.28 });
    this.noise({ dur: 0.08, vol: 0.14, f: 1200, q: 4, delay: 0.28 });
  }

  siren() {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime, dur = 1.2;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const fl = this.ctx.createBiquadFilter();
      o.type = 'sawtooth';
      fl.type = 'lowpass'; fl.frequency.value = 2200;
      for (let i = 0; i < 4; i++) {
        o.frequency.setValueAtTime(i % 2 ? 640 : 960, t + i * 0.3);
        o.frequency.exponentialRampToValueAtTime(i % 2 ? 960 : 640, t + i * 0.3 + 0.28);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.04);
      g.gain.setValueAtTime(0.12, t + dur - 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(fl); fl.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.05);
    } catch { /* ignore */ }
  }

  tip() {
    this.tone({ f: 196, f2: 185, dur: 0.16, vol: 0.14, type: 'triangle' });
    this.tone({ f: 233, f2: 220, dur: 0.22, vol: 0.14, type: 'triangle', delay: 0.17 });
    this.noise({ dur: 0.35, vol: 0.08, filter: 'bandpass', f: 600, f2: 3500, q: 1.2, attack: 0.1, delay: 0.3 });
  }

  up() { this.tone({ f: 660, f2: 990, dur: 0.07, vol: 0.07, type: 'triangle' }); }
  down() { this.tone({ f: 520, f2: 330, dur: 0.08, vol: 0.07, type: 'triangle' }); }

  trade() {
    this.noise({ dur: 0.02, vol: 0.1, f: 3500, q: 3, attack: 0.001 });
    this.tone({ f: 880, dur: 0.07, vol: 0.1, type: 'square', delay: 0.025 });
    this.tone({ f: 1320, dur: 0.1, vol: 0.09, type: 'square', delay: 0.07 });
  }

  tick() {
    this.noise({ dur: 0.02, vol: 0.09, f: 4200, q: 5, attack: 0.001 });
    this.tone({ f: 1400, dur: 0.03, vol: 0.07, type: 'square', attack: 0.001 });
  }

  turn() {
    this.tone({ f: 784, dur: 0.22, vol: 0.14, type: 'sine' });
    this.tone({ f: 1175, dur: 0.4, vol: 0.14, type: 'sine', delay: 0.14 });
    this.tone({ f: 2349, dur: 0.25, vol: 0.03, type: 'sine', delay: 0.14 });
  }

  build() {
    this.tone({ f: 140, f2: 60, dur: 0.15, vol: 0.3, type: 'sine' });
    this.noise({ dur: 0.06, vol: 0.18, f: 1000, q: 1, attack: 0.001 });
    [2093, 2637, 3136, 4186].forEach((f, i) => {
      this.tone({ f, dur: 0.18, vol: 0.05, type: 'sine', delay: 0.14 + i * 0.05 });
    });
  }

  crash() {
    this.noise({ dur: 0.9, vol: 0.2, filter: 'bandpass', f: 500, f2: 1500, q: 0.8, attack: 0.5 });
    this.noise({ dur: 0.9, vol: 0.1, filter: 'bandpass', f: 1100, f2: 700, q: 1.2, attack: 0.4 });
    this.tone({ f: 220, f2: 40, dur: 1.1, vol: 0.32, type: 'sine', delay: 0.55 });
    this.noise({ dur: 0.3, vol: 0.2, filter: 'lowpass', f: 400, q: 0.7, delay: 0.55, attack: 0.005 });
  }

  win() {
    const seq = [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42]];
    seq.forEach(([f, d]) => {
      this.tone({ f, dur: 0.2, vol: 0.13, type: 'square', delay: d });
      this.tone({ f: f / 2, dur: 0.2, vol: 0.08, type: 'triangle', delay: d });
    });
    [[523, 1047, 1319], [587, 784, 1175], [659, 1047, 1568]].forEach((c, i) => {
      c.forEach((f) => {
        this.tone({ f, dur: i === 2 ? 0.9 : 0.22, vol: 0.09, type: 'square', delay: 0.62 + i * 0.22 });
      });
      this.tone({ f: c[0] / 2, dur: i === 2 ? 0.9 : 0.22, vol: 0.1, type: 'triangle', delay: 0.62 + i * 0.22 });
    });
    for (let i = 0; i < 6; i++) {
      this.tone({ f: 2093 + i * 400, dur: 0.2, vol: 0.04, type: 'sine', delay: 1.28 + i * 0.1 });
    }
  }

  click() {
    this.tone({ f: 900, f2: 600, dur: 0.035, vol: 0.07, type: 'triangle', attack: 0.001 });
  }

  error() {
    this.tone({ f: 150, f2: 110, dur: 0.22, vol: 0.12, type: 'sawtooth' });
    this.tone({ f: 155, f2: 112, dur: 0.22, vol: 0.08, type: 'square' });
  }

  // cash-register "ka-ching": drawer clunk, bell, then coins
  kaching() {
    this.noise({ dur: 0.08, vol: 0.22, filter: 'lowpass', f: 900, q: 0.7 });
    this.tone({ f: 120, f2: 70, dur: 0.1, vol: 0.25 });
    this.tone({ f: 2093, dur: 0.7, vol: 0.13, type: 'sine', delay: 0.09 });
    this.tone({ f: 2637, dur: 0.8, vol: 0.11, type: 'sine', delay: 0.09 });
    this.tone({ f: 4186, dur: 0.5, vol: 0.05, type: 'sine', delay: 0.09 });
    for (let i = 0; i < 7; i++) this.noise({ dur: 0.03, vol: 0.06, f: 5000 + Math.random() * 3000, q: 8, delay: 0.25 + i * 0.045 + Math.random() * 0.02 });
  }

  // losing money: sad descending "wah-wah" and a dull thud
  loss() {
    [[392, 370], [370, 349], [349, 330], [330, 262]].forEach(([a, b], i) => {
      this.tone({ f: a, f2: b, dur: i === 3 ? 0.6 : 0.22, vol: 0.11, type: 'sawtooth', delay: i * 0.22 });
      this.tone({ f: a / 2, f2: b / 2, dur: i === 3 ? 0.6 : 0.22, vol: 0.08, type: 'triangle', delay: i * 0.22 });
    });
    this.tone({ f: 90, f2: 45, dur: 0.35, vol: 0.25, delay: 0.66 });
  }

  // background music: "Casino Lounge Jazz" by BudgetPixel AI (CC BY 4.0)
  music(on) {
    if (!this.track) {
      this.track = new Audio('/music/casino-lounge-jazz.mp3');
      this.track.loop = true;
      this.musicOff = rd('br_music', '1') === '0';
    }
    if (on === false) { this.track.pause(); return; }
    this.track.volume = this.muted || this.musicOff ? 0 : 0.32 * this.volume;
    if (!this.musicOff && !this.muted) this.track.play().catch(() => {});
  }
  toggleMusic() {
    this.music();
    this.musicOff = !this.musicOff;
    wr('br_music', this.musicOff ? '0' : '1');
    if (this.musicOff) this.track.pause(); else this.music();
    return !this.musicOff;
  }
}

export const sfx = new Sfx();
