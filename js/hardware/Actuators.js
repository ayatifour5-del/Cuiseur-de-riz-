/**
 * Sorties du cuiseur (Conception §2.2 et §2.4).
 *  - HeatingElement : élément chauffant 250 W, tout ou rien.
 *  - Led            : voyant tout ou rien (indicateur d'opération, voyants de mode).
 *  - Buzzer         : signal sonore de durée donnée (3 s ou 0,5 s).
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class HeatingElement extends RR.hw.HardwareComponent {
    constructor(ratedW = 250) {
      super('heater', `Élément chauffant ${ratedW} W`);
      this.ratedW = ratedW;
      this.commanded = false;
    }

    /** Commande tout ou rien envoyée par le logiciel (via M6). */
    set(on) {
      const v = !!on && this.powered;
      if (v === this.commanded) return;
      this.commanded = v;
      this.emit('change', this);
    }

    /** Puissance réellement dissipée (0 si hors tension). */
    get outputW() {
      return this.powered && this.commanded ? this.ratedW : 0;
    }

    onPowerChange(on) {
      if (!on) this.commanded = false; // relais ouvert hors tension
    }
  }

  class Led extends RR.hw.HardwareComponent {
    constructor(id, label) {
      super(id, label);
      this.isOn = false;
    }

    set(on) {
      const v = !!on && this.powered;
      if (v === this.isOn) return;
      this.isOn = v;
      this.emit('change', this);
    }

    onPowerChange(on) {
      if (!on) this.isOn = false;
    }
  }

  class OperationIndicator extends Led {
    constructor() {
      super('indicator', 'Indicateur d\'opération');
    }
  }

  class Buzzer extends RR.hw.HardwareComponent {
    constructor() {
      super('buzzer', 'Signal sonore');
      this.activeUntil = 0;
      this.lastBeep = null;
    }

    /**
     * Émet un signal sonore.
     * @param {number} durationMs  durée (3000 fin de cuisson, 500 confirmation)
     * @param {'end'|'confirm'} kind
     */
    beep(durationMs, kind) {
      if (!this.powered) return;
      this.lastBeep = { durationMs, kind, at: performance.now() };
      this.activeUntil = performance.now() + durationMs;
      this.emit('beep', this.lastBeep);
    }

    get isActive() {
      return this.powered && performance.now() < this.activeUntil;
    }
  }

  RR.hw.HeatingElement = HeatingElement;
  RR.hw.Led = Led;
  RR.hw.OperationIndicator = OperationIndicator;
  RR.hw.Buzzer = Buzzer;
})((window.RR = window.RR || {}));
