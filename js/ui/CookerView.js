/**
 * Vue du cuiseur : relie les constituants matériels au dessin HTML/CSS.
 *  - entrées : clics/appuis sur les touches → PushButton.press()/release()
 *              couvercle, marmite → PotSensor.setPresent()
 *  - sorties : afficheur, voyants, buzzer, chauffe, vapeur.
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  class CookerView extends RR.EventEmitter {
    constructor(sim, audio) {
      super();
      this.sim = sim;
      this.b = sim.board;
      this.audio = audio;
      this.el = document.getElementById('cooker');
      this.lidOpen = false;
      this.riceState = 'raw';
      this._steamAcc = 0;
      this.seg = new RR.ui.SevenSegmentView(document.getElementById('seg'));
      this._buildLidHoles();
      this._bindOutputs();
      this._bindInputs();
      this._renderDisplay();
    }

    _buildLidHoles() {
      const plate = document.getElementById('lidPlate');
      const rings = [[86, 22], [60, 14]];
      rings.forEach(([r, n]) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const h = document.createElement('span');
          h.className = 'lid__hole';
          h.style.left = `calc(50% + ${Math.cos(a) * r}px)`;
          h.style.top = `calc(50% + ${Math.sin(a) * r}px)`;
          plate.appendChild(h);
        }
      });
    }

    // ------------------------------------------------------------------
    // Sorties matérielles → DOM
    // ------------------------------------------------------------------
    _bindOutputs() {
      const b = this.b;
      b.display.on('change', () => this._renderDisplay());

      const opLed = document.getElementById('opLed');
      b.indicator.on('change', (l) => opLed.classList.toggle('on', l.isOn));

      Object.entries(b.modeLeds).forEach(([mode, led]) => {
        const el = this.el.querySelector(`[data-led="${mode}"]`);
        led.on('change', (l) => {
          el.classList.toggle('on', l.isOn);
          el.closest('.key').classList.toggle('key--selected', l.isOn);
        });
      });

      const speaker = document.getElementById('speaker');
      b.buzzer.on('beep', ({ durationMs, kind }) => {
        this.audio.beep(durationMs, kind);
        speaker.classList.remove('ring', 'ring--long');
        void speaker.offsetWidth;
        speaker.classList.add(kind === 'end' ? 'ring--long' : 'ring');
        setTimeout(() => speaker.classList.remove('ring', 'ring--long'), durationMs);
      });

      const scene = document.getElementById('scene');
      const syncPlug = (on) => {
        this.el.classList.toggle('is-off', !on);
        scene.classList.toggle('plugged', on);
        scene.classList.toggle('unplugged', !on);
      };
      syncPlug(b.power.isOn);
      b.power.on('power', (on) => { syncPlug(on); this.audio.plug(on); });

      // Clic du relais de l'élément chauffant (audible à vitesse réelle seulement)
      b.heater.on('change', () => { if (this.sim.effectiveSpeed <= 10) this.audio.relay(); });

      b.debug.on('trace', (e) => {
        if (e.code === 'COOK_START') this._setRice('cooking');
        if (e.code === 'COOK_END') this._setRice('cooked');
      });
    }

    _renderDisplay() {
      const d = this.b.display;
      this.seg.render(d.powered ? d.text : '', d.blink);
      this.el.querySelectorAll('[data-ann]').forEach((el) => {
        el.classList.toggle('on', d.powered && !!d.annunciators[el.dataset.ann]);
      });
    }

    // ------------------------------------------------------------------
    // Entrées utilisateur → constituants
    // ------------------------------------------------------------------
    _bindInputs() {
      this.el.querySelectorAll('[data-btn]').forEach((el) => {
        const btn = this.b.buttons[el.dataset.btn];
        const down = (e) => {
          e.preventDefault();
          if (e.pointerId !== undefined && el.setPointerCapture) el.setPointerCapture(e.pointerId);
          this.audio.click();
          btn.press();
        };
        const up = () => btn.release();
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('lostpointercapture', up);
        el.addEventListener('contextmenu', (e) => e.preventDefault());
        btn.on('down', () => el.classList.add('pressed'));
        btn.on('up', () => el.classList.remove('pressed', 'long-done'));
        btn.on('long', () => el.classList.add('long-done'));
      });

      const lid = document.getElementById('lid');
      lid.addEventListener('click', () => this.setLid(!this.lidOpen));
      lid.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.setLid(!this.lidOpen); } });

      document.getElementById('outlet').addEventListener('click', () => {
        const p = this.b.power;
        if (p.isOn) p.unplug(); else p.plug();
      });

      const mouth = document.getElementById('mouth');
      mouth.addEventListener('click', () => { if (this.lidOpen) this.togglePot(); });
    }

    setLid(open) {
      if (this.lidOpen === open) return;
      this.lidOpen = open;
      this.audio.lid(open);
      this.el.classList.toggle('open', open);
      this.emit('lid', open);
    }

    togglePot() {
      this.setPot(!this.b.potSensor.present);
    }

    setPot(present) {
      if (present && !this.lidOpen) this.setLid(true);
      if (!present && !this.lidOpen) this.setLid(true);
      const fw = this.sim.firmware;
      const idle = !fw || !fw.inCycle;
      this.b.potSensor.setPresent(present);
      setTimeout(() => this.audio.pot(present), this.lidOpen ? 0 : 300);
      this.el.classList.toggle('no-pot', !present);
      if (present && idle && this.riceState === 'cooked') this._setRice('raw'); // nouvelle portion
      this.emit('pot', present);
    }

    _setRice(state) {
      this.riceState = state;
      const r = document.getElementById('rice');
      r.className = `rice rice--${state}`;
    }

    // ------------------------------------------------------------------
    // Rendu continu (appelé à chaque image)
    // ------------------------------------------------------------------
    update(dtMs) {
      const T = this.sim.plant.temperature;
      const heating = this.b.heater.outputW > 0;
      this.el.style.setProperty('--heat', heating ? '1' : '0');
      const hot = Math.min(1, Math.max(0, (T - 40) / 100));
      this.el.style.setProperty('--hot', hot.toFixed(3));

      // Vapeur et frémissement : au-dessus de 85 °C avec la marmite en place
      const potIn = this.b.potSensor.present;
      const simmer = potIn && T > 85 ? Math.min(1, (T - 85) / 25) * (this.lidOpen ? 1 : 0.6) : 0;
      this.audio.simmer(simmer, dtMs);
      if (potIn && T > 85) {
        const rate = (T - 85) / 25 * (this.lidOpen ? 9 : 5); // bouffées / s
        this._steamAcc += (rate * dtMs) / 1000;
        while (this._steamAcc >= 1) { this._steamAcc -= 1; this._puff(); }
      }
    }

    _puff() {
      const host = document.getElementById('steam');
      if (host.childElementCount > 40) return;
      const p = document.createElement('span');
      p.className = 'puff';
      const x = this.lidOpen ? 150 + Math.random() * 80 : 248 + Math.random() * 10;
      const y = this.lidOpen ? 215 : 163;
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
      p.style.setProperty('--s', (0.6 + Math.random() * 0.9).toFixed(2));
      p.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
      host.appendChild(p);
      p.addEventListener('animationend', () => p.remove());
    }
  }

  RR.ui.CookerView = CookerView;
})((window.RR = window.RR || {}));
