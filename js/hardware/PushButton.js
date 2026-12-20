/**
 * Bouton-poussoir avec détection d'appui bref / long (DC-03 : long ≥ 2 s).
 * La durée d'appui est mesurée en temps réel : c'est le doigt de
 * l'utilisateur qui la fixe, quelle que soit la vitesse de simulation.
 *
 * Événements :
 *  - 'down' / 'up'   : état mécanique (pour l'animation)
 *  - 'short'         : appui bref (au relâchement, ou dès l'appui si pas d'appui long)
 *  - 'long'          : appui maintenu ≥ 2 s (émis pendant l'appui)
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class PushButton extends RR.hw.HardwareComponent {
    /**
     * @param {string} id
     * @param {string} label
     * @param {{supportsLong?: boolean}} opts
     */
    constructor(id, label, { supportsLong = false } = {}) {
      super(id, label);
      this.supportsLong = supportsLong;
      this.isDown = false;
      this._timer = null;
      this._longFired = false;
    }

    press() {
      if (this.isDown) return;
      this.isDown = true;
      this._longFired = false;
      this.emit('down', this);
      if (!this.supportsLong) {
        if (this.powered) this.emit('short', this);
        return;
      }
      this._timer = setTimeout(() => {
        if (this.isDown) {
          this._longFired = true;
          if (this.powered) this.emit('long', this);
        }
      }, RR.CONST.LONG_PRESS_MS);
    }

    release() {
      if (!this.isDown) return;
      this.isDown = false;
      clearTimeout(this._timer);
      this.emit('up', this);
      if (this.supportsLong && !this._longFired && this.powered) this.emit('short', this);
    }
  }

  RR.hw.PushButton = PushButton;
})((window.RR = window.RR || {}));
