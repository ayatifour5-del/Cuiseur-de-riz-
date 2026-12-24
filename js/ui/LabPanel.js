/**
 * Banc d'essai (panneau de gauche) : agit sur le monde physique
 * — secteur, marché, marmite, couvercle, vitesse, injection de défaut —
 * et montre l'état de chaque constituant matériel.
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  class LabPanel {
    constructor(sim, cooker) {
      this.sim = sim;
      this.cooker = cooker;
      this.b = sim.board;
      this.$ = (id) => document.getElementById(id);
      this._bind();
      this._syncPower();
      this._syncMarket();
      this._syncSpeed();
    }

    _bind() {
      const b = this.b;
      this.$('powerSwitch').addEventListener('click', () => this.togglePower());
      b.power.on('power', () => this._syncPower());

      this.$('marketCtrl').querySelectorAll('[data-market]').forEach((btn) => {
        btn.addEventListener('click', () => {
          try {
            b.power.setMarket(btn.dataset.market);
          } catch (err) {
            RR.ui.toast('warn', 'Configuration secteur', err.message);
          }
        });
      });
      b.power.on('market', () => this._syncMarket());

      this.$('potToggle').addEventListener('click', () => this.cooker.togglePot());
      this.$('lidToggle').addEventListener('click', () => this.cooker.setLid(!this.cooker.lidOpen));
      this.cooker.on('pot', () => this._syncPot());
      this.cooker.on('lid', () => this._syncLid());
      this._syncPot(); this._syncLid();

      this.$('speedCtrl').querySelectorAll('[data-speed]').forEach((btn) => {
        btn.addEventListener('click', () => this.sim.setSpeed(Number(btn.dataset.speed)));
      });
      this.sim.on('speed', () => this._syncSpeed());

      this.$('faultForceHeat').addEventListener('change', (e) => {
        RR.ui.faultForceHeat = e.target.checked;
        if (e.target.checked) RR.ui.toast('danger', 'Défaut injecté', 'M2 demande la chauffe en permanence. M3 doit couper à 135 °C.');
      });
    }

    togglePower() {
      const p = this.b.power;
      if (p.isOn) p.unplug(); else p.plug();
    }

    _syncPower() {
      const on = this.b.power.isOn;
      const sw = this.$('powerSwitch');
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-checked', String(on));
      this.$('marketCtrl').classList.toggle('locked', on);
    }

    _syncMarket() {
      const id = this.b.power.market.id;
      this.$('marketCtrl').querySelectorAll('[data-market]').forEach((btn) => btn.classList.toggle('active', btn.dataset.market === id));
    }

    _syncPot() {
      const p = this.b.potSensor.present;
      this.$('potToggle').innerHTML = `Marmite : <b>${p ? 'en place' : 'retirée'}</b>`;
      this.$('potToggle').classList.toggle('alert', !p);
    }

    _syncLid() {
      this.$('lidToggle').innerHTML = `Couvercle : <b>${this.cooker.lidOpen ? 'ouvert' : 'fermé'}</b>`;
    }

    _syncSpeed() {
      this.$('speedCtrl').querySelectorAll('[data-speed]').forEach((btn) => btn.classList.toggle('active', Number(btn.dataset.speed) === this.sim.speed));
    }

    /** Tableau des constituants matériels (≈ 10 fois par seconde). */
    update() {
      const b = this.b;
      const on = b.power.isOn;
      const m = b.power.market;
      const set = (id, txt, state) => {
        const el = this.$(id);
        el.textContent = txt;
        el.dataset.state = state || '';
      };
      set('hwPower', on ? `${m.voltage} V · ${m.frequency} Hz` : 'coupé', on ? 'ok' : 'off');
      set('hwCpu', on ? `actif · boot n°${b.cpu.bootCount}` : 'arrêté', on ? 'ok' : 'off');
      set('hwClock', on ? RR.ui.fmtClock(b.clock.now()) : '—', on ? 'ok' : 'off');
      set('hwTemp', on ? `${this.sim.plant.temperature.toFixed(1)} °C` : '—', on ? (this.sim.plant.temperature >= 130 ? 'alert' : 'ok') : 'off');
      set('hwPot', b.potSensor.present ? 'présente' : 'absente', b.potSensor.present ? 'ok' : 'alert');
      set('hwHeater', b.heater.outputW > 0 ? 'ON · 250 W' : 'OFF', b.heater.outputW > 0 ? 'hot' : 'off');
      set('hwDisplay', on ? (b.display.text || '—') : 'éteint', on ? 'ok' : 'off');
      set('hwIndicator', b.indicator.isOn ? 'allumé' : 'éteint', b.indicator.isOn ? 'hot' : 'off');
      set('hwBuzzer', b.buzzer.isActive ? '♪ en cours' : 'repos', b.buzzer.isActive ? 'hot' : 'off');

      // crochet de test : appliqué au logiciel courant (même après reboot)
      const fw = this.sim.firmware;
      if (fw) fw.m2.testForceHeat = !!RR.ui.faultForceHeat;
    }
  }

  RR.ui.LabPanel = LabPanel;
})((window.RR = window.RR || {}));
