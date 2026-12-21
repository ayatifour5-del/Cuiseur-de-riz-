/**
 * Horloge propre à l'unité de traitement (oscillateur à quartz).
 * Le logiciel mesure le temps avec elle et non avec la fréquence du secteur :
 * comportement identique à 50 Hz et à 60 Hz (ENF Compatibilité).
 * Le compteur repart de 0 à chaque mise sous tension (comme millis()).
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class SystemClock extends RR.hw.HardwareComponent {
    constructor() {
      super('clk', 'Horloge à quartz de l\'unité de traitement');
      this.ms = 0;
    }

    onPowerChange(on) {
      if (on) this.ms = 0;
    }

    advance(ms) {
      if (this.powered) this.ms += ms;
    }

    now() {
      return this.ms;
    }
  }

  RR.hw.SystemClock = SystemClock;
})((window.RR = window.RR || {}));
