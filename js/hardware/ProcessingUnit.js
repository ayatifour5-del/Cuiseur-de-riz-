/**
 * Unité de traitement (microcontrôleur) — exécute le logiciel M0…M6.
 * À la mise sous tension, la RAM est vierge : un nouveau logiciel est
 * instancié puis démarré (boot). À la coupure, tout est perdu.
 * C'est ce qui garantit la reprise en état sûr (FI-09, ENF Robustesse).
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class ProcessingUnit extends RR.hw.HardwareComponent {
    /**
     * @param {object} board            la carte et ses constituants
     * @param {(board:object)=>object} firmwareFactory  crée le logiciel (M0)
     */
    constructor(board, firmwareFactory) {
      super('cpu', 'Unité de traitement');
      this.board = board;
      this.firmwareFactory = firmwareFactory;
      this.firmware = null;
      this._acc = 0;
      this.bootCount = 0;
    }

    onPowerChange(on) {
      if (on) {
        this._acc = 0;
        this.bootCount++;
        this.firmware = this.firmwareFactory(this.board); // RAM vierge
        this.firmware.boot();
      } else {
        if (this.firmware) this.firmware.shutdown();
        this.firmware = null;
      }
    }

    /** Fait avancer l'horloge et exécute la boucle de commande chaque seconde. */
    tick(ms) {
      if (!this.powered || !this.firmware) return;
      this.board.clock.advance(ms);
      this._acc += ms;
      while (this._acc >= RR.CONST.LOOP_PERIOD_MS) {
        this._acc -= RR.CONST.LOOP_PERIOD_MS;
        this.firmware.loop();
      }
    }
  }

  RR.hw.ProcessingUnit = ProcessingUnit;
})((window.RR = window.RR || {}));
