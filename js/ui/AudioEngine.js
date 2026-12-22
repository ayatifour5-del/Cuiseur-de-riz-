/**
 * Moteur sonore (Web Audio) : tous les sons sont synthétisés, aucun fichier.
 *  - touches du cuiseur, boutons de l'interface, interrupteurs
 *  - couvercle, marmite, prise, relais de l'élément chauffant
 *  - buzzer du cuiseur (fin 3 s, confirmation 0,5 s)
 *  - ambiance : frémissement du riz selon la température
 * Le navigateur exige un geste de l'utilisateur : unlock() est appelé au
 * clic sur « Entrer dans la cuisine ».
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ambient = true;
      this._simmerGain = null;
      this._simmerLevel = 0;
      this._lastRelay = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this._startSimmer();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }

    setAmbient(on) { this.ambient = on; }

    get _ok() { return !!this.ctx && !this.muted; }
    get _t() { return this.ctx.currentTime + 0.005; }

    // ---------------------------------------------------------- briques
    _tone(freq, t, dur, vol, type = 'sine', to = null) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 4));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    _noise(t, dur, vol, { type = 'bandpass', freq = 1500, q = 1, to = null } = {}) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noise;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
      f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.008, dur / 4));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(this.master);
      s.start(t, Math.random() * 0.5);
      s.stop(t + dur + 0.05);
    }

    // ---------------------------------------------------------- interface
    /** Touche caoutchouc du cuiseur. */
    click() {
      if (!this._ok) return;
      const t = this._t;
      this._noise(t, 0.025, 0.12, { type: 'bandpass', freq: 2400, q: 3 });
      this._tone(1600, t, 0.03, 0.05, 'triangle');
    }

    /** Bouton de l'interface (onglet, vitesse…). */
    tap() {
      if (!this._ok) return;
      this._tone(560, this._t, 0.07, 0.07, 'sine', 880);
    }

    /** Interrupteur / case à cocher. */
    toggle(on = true) {
      if (!this._ok) return;
      const t = this._t;
      this._noise(t, 0.02, 0.2, { freq: on ? 2200 : 1500, q: 4 });
      this._noise(t + 0.045, 0.03, 0.14, { freq: on ? 1200 : 900, q: 4 });
    }

    lid(open) {
      if (!this._ok) return;
      const t = this._t;
      if (open) {
        this._noise(t, 0.22, 0.05, { freq: 500, to: 1600, q: 6 });       // charnière
        this._noise(t + 0.24, 0.05, 0.22, { freq: 1300, q: 3 });          // clac
        this._tone(220, t + 0.24, 0.08, 0.08, 'sine');
      } else {
        this._noise(t, 0.14, 0.32, { type: 'lowpass', freq: 500 });       // bruit sourd
        this._tone(105, t, 0.16, 0.25, 'sine', 70);
        this._noise(t + 0.02, 0.04, 0.12, { freq: 2600, q: 3 });          // loquet
      }
    }

    pot(present) {
      if (!this._ok) return;
      const t = this._t;
      [1180, 2650, 4120, 5300].forEach((f, i) => this._tone(f, t + (present ? 0.06 : 0), 0.7 - i * 0.12, 0.05 / (i + 1), 'sine'));
      this._noise(t, 0.14, 0.05, { freq: 3200, q: 2 });
      if (present) { this._tone(140, t + 0.05, 0.12, 0.2, 'sine', 90); this._noise(t + 0.05, 0.08, 0.2, { type: 'lowpass', freq: 600 }); }
    }

    plug(on) {
      if (!this._ok) return;
      const t = this._t;
      if (on) {
        this._tone(170, t, 0.09, 0.25, 'sine', 110);
        this._noise(t, 0.06, 0.25, { type: 'lowpass', freq: 900 });
        for (let i = 0; i < 4; i++) this._noise(t + 0.05 + Math.random() * 0.1, 0.008, 0.08, { type: 'highpass', freq: 5000 });
        this._tone(660, t + 0.35, 0.12, 0.05, 'sine');                    // mise sous tension
        this._tone(990, t + 0.47, 0.18, 0.05, 'sine');
      } else {
        this._tone(240, t, 0.08, 0.2, 'sine', 120);
        this._noise(t, 0.05, 0.2, { freq: 1800, q: 2 });
      }
    }

    /** Petit clic du relais de l'élément chauffant (limité pour ne pas saturer). */
    relay() {
      if (!this._ok) return;
      const now = performance.now();
      if (now - this._lastRelay < 150) return;
      this._lastRelay = now;
      const t = this._t;
      this._noise(t, 0.01, 0.09, { type: 'highpass', freq: 3000 });
      this._tone(3400, t, 0.008, 0.02, 'square');
    }

    refuse() {
      if (!this._ok) return;
      const t = this._t;
      this._tone(196, t, 0.1, 0.07, 'triangle');
      this._tone(150, t + 0.13, 0.14, 0.07, 'triangle');
    }

    chime() {
      if (!this._ok) return;
      const t = this._t;
      [784, 988, 1175, 1568].forEach((f, i) => this._tone(f, t + i * 0.09, 0.45, 0.06, 'sine'));
    }

    welcome() {
      if (!this._ok) return;
      const t = this._t;
      [523, 659, 784].forEach((f, i) => this._tone(f, t + i * 0.11, 0.5, 0.05, 'sine'));
    }

    // ---------------------------------------------------------- buzzer du cuiseur
    beep(durationMs, kind) {
      if (!this._ok) return;
      const t = this._t + 0.02;
      if (kind === 'end') {
        const p = durationMs / 3000;
        for (let i = 0; i < 3; i++) {
          this._tone(1046, t + i * p, 0.25 * p, 0.08, 'square');
          this._tone(1318, t + i * p + 0.3 * p, 0.7 * p, 0.08, 'square');
        }
      } else {
        this._tone(1568, t, durationMs / 1000, 0.07, 'sine');
      }
    }

    // ---------------------------------------------------------- ambiance
    _startSimmer() {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 420;
      this._simmerGain = this.ctx.createGain();
      this._simmerGain.gain.value = 0;
      s.connect(f).connect(this._simmerGain).connect(this.master);
      s.start();
    }

    /**
     * @param {number} level  0…1 (intensité du frémissement)
     * @param {number} dtMs   temps réel écoulé (pour les « blop »)
     */
    simmer(level, dtMs) {
      if (!this.ctx) return;
      const l = this.ambient ? level : 0;
      if (Math.abs(l - this._simmerLevel) > 0.01) {
        this._simmerLevel = l;
        this._simmerGain.gain.setTargetAtTime(l * 0.07, this.ctx.currentTime, 0.4);
      }
      if (!this._ok || l <= 0) return;
      if (Math.random() < (l * 7 * dtMs) / 1000) {
        const f = 260 + Math.random() * 420;
        this._tone(f, this._t, 0.05 + Math.random() * 0.04, 0.025 * l + 0.01, 'sine', f * 1.6);
      }
    }
  }

  RR.ui.AudioEngine = AudioEngine;
})((window.RR = window.RR || {}));
