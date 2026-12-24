/**
 * Simulateur : relie le monde physique (ThermalPlant) à la carte (Board)
 * et gère la distorsion temporelle (×1 … ×900).
 * Le temps simulé avance par pas de 1 s, comme la boucle de commande.
 */
(function (RR) {
  'use strict';
  RR.sim = RR.sim || {};

  const SAMPLE_EVERY_MS = 5000;
  const MAX_SAMPLES = 6000;

  class Simulator extends RR.EventEmitter {
    constructor() {
      super();
      this.plant = new RR.sim.ThermalPlant();
      this.board = RR.hw.createBoard({
        plant: this.plant,
        market: 'AMERIQUE',
        firmwareFactory: (board) => new RR.sw.M0_MainController(board),
      });
      this.speed = 1;
      this.simMs = 0;
      this._acc = 0;
      this._lastSample = -Infinity;
      this.samples = [];
      this.maxTemp = this.plant.temperature;
    }

    /** Logiciel en cours d'exécution (null hors tension). */
    get firmware() {
      return this.board.cpu.firmware;
    }

    /** Pendant le réglage du délai, on repasse à ×1 (validation 5 s, DC-02). */
    get settingDelay() {
      const fw = this.firmware;
      return !!fw && fw.m5.state === RR.sw.M5_DelayedStart.STATE.SETTING;
    }

    get effectiveSpeed() {
      return this.settingDelay ? 1 : this.speed;
    }

    setSpeed(speed) {
      this.speed = speed;
      this.emit('speed', speed);
    }

    /** Appelé à chaque image avec le temps réel écoulé. */
    frame(realDtMs) {
      const dt = Math.min(realDtMs, 250);
      this._acc += dt * this.effectiveSpeed;
      let steps = 0;
      while (this._acc >= 1000 && steps < 5000) {
        this._acc -= 1000;
        this._stepSecond();
        steps++;
        if (this.settingDelay && this.speed !== 1) { this._acc = Math.min(this._acc, 1000); }
      }
      if (steps >= 5000) this._acc = 0;
    }

    _stepSecond() {
      this.simMs += 1000;
      const b = this.board;
      this.plant.step(1, b.heater.outputW, b.potSensor.present);
      b.cpu.tick(1000);
      if (this.plant.temperature > this.maxTemp) this.maxTemp = this.plant.temperature;

      if (this.simMs - this._lastSample >= SAMPLE_EVERY_MS) {
        this._lastSample = this.simMs;
        const fw = this.firmware;
        this.samples.push({
          t: this.simMs,
          T: this.plant.temperature,
          sp: fw && fw.m2.setpoint != null && fw.inCycle ? fw.m2.setpoint : null,
          heat: b.heater.outputW > 0,
        });
        if (this.samples.length > MAX_SAMPLES) this.samples.splice(0, this.samples.length - MAX_SAMPLES);
      }
    }
  }

  RR.sim.Simulator = Simulator;
})((window.RR = window.RR || {}));
