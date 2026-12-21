/**
 * Capteurs du cuiseur (Conception §2.2 et §2.4).
 *  - TemperatureSensor : valeur en °C, résolution 0,1 °C (exigé : 1 °C ou mieux).
 *  - PotSensor         : capteur de présence de la marmite, tout ou rien (EF7).
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class TemperatureSensor extends RR.hw.HardwareComponent {
    /** @param {RR.sim.ThermalPlant} plant  le monde physique mesuré */
    constructor(plant) {
      super('temp', 'Capteur de température');
      this.plant = plant;
    }

    /** Lecture : NaN si non alimenté. Bruit de mesure ±0,15 °C. */
    read() {
      if (!this.powered) return NaN;
      const noise = (Math.random() - 0.5) * 0.3;
      return Math.round((this.plant.temperature + noise) * 10) / 10;
    }
  }

  class PotSensor extends RR.hw.HardwareComponent {
    constructor() {
      super('pot', 'Capteur de présence de la marmite');
      this.present = true; // état physique (marmite posée ou non)
    }

    /** Action physique de l'utilisateur : poser / retirer la marmite. */
    setPresent(present) {
      if (this.present === present) return;
      this.present = present;
      this.emit('change', this);
    }

    /** Lecture électrique : faux si le capteur n'est pas alimenté. */
    read() {
      return this.powered && this.present;
    }
  }

  RR.hw.TemperatureSensor = TemperatureSensor;
  RR.hw.PotSensor = PotSensor;
})((window.RR = window.RR || {}));
