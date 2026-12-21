/**
 * Modèle thermique du cuiseur (le « monde physique », hors logiciel).
 *   C · dT/dt = P_chauffe − k · (T − T_ambiante)
 * Valeurs choisies pour qu'un élément de 250 W puisse suivre les trois
 * courbes et puisse dépasser 140 °C s'il n'était pas coupé (test EF9).
 */
(function (RR) {
  'use strict';
  RR.sim = RR.sim || {};

  class ThermalPlant {
    constructor({ ambient = 25, capacity = 1250, loss = 1.61 } = {}) {
      this.ambient = ambient;     // °C
      this.capacity = capacity;   // J/°C (marmite + eau + riz)
      this.loss = loss;           // W/°C (pertes vers l'air)
      this.temperature = ambient;
    }

    /**
     * @param {number} dtS          pas de temps (s)
     * @param {number} heaterW      puissance dissipée (W)
     * @param {boolean} potPresent  sans marmite, la plaque seule chauffe/refroidit plus vite
     */
    step(dtS, heaterW, potPresent) {
      const C = potPresent ? this.capacity : this.capacity * 0.35;
      const dT = ((heaterW - this.loss * (this.temperature - this.ambient)) / C) * dtS;
      this.temperature += dT;
    }
  }

  RR.sim.ThermalPlant = ThermalPlant;
})((window.RR = window.RR || {}));
