/**
 * Classe de base de tous les constituants physiques du cuiseur
 * (Conception §2.2). Un constituant n'est actif que s'il est alimenté.
 * Les constituants n'ont aucune connaissance du logiciel : le logiciel
 * ne les voit qu'au travers du module M6.
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class HardwareComponent extends RR.EventEmitter {
    /**
     * @param {string} id     identifiant court (ex. 'heater')
     * @param {string} label  nom du constituant (ex. 'Élément chauffant 250 W')
     */
    constructor(id, label) {
      super();
      this.id = id;
      this.label = label;
      this.powered = false;
    }

    /** Appelé par la carte (Board) quand l'alimentation change. */
    setPowered(on) {
      if (this.powered === on) return;
      this.powered = on;
      this.onPowerChange(on);
      this.emit('change', this);
    }

    /** À surcharger : comportement du constituant à la mise sous/hors tension. */
    onPowerChange(_on) {}
  }

  RR.hw.HardwareComponent = HardwareComponent;
})((window.RR = window.RR || {}));
