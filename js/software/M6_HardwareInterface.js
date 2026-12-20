/**
 * M6 — Module de communication avec le matériel et les capteurs.
 * FI-13 : seul point de contact du logiciel avec le matériel.
 * Aucun autre module n'accède directement à la carte.
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};

  const BUTTONS = ['RAPIDE', 'NORMAL', 'LENT', 'START', 'PLUS', 'MINUS'];

  class M6_HardwareInterface {
    constructor(board) {
      this._b = board;
      this._unsubs = [];
    }

    // ---- Entrées -------------------------------------------------------
    readTemperature() { return this._b.tempSensor.read(); }
    isPotPresent()    { return this._b.potSensor.read(); }
    now()             { return this._b.clock.now(); }

    /** Abonne le logiciel aux événements des boutons (interruptions). */
    onButtons(handler) {
      BUTTONS.forEach((name) => {
        const btn = this._b.buttons[name];
        this._unsubs.push(btn.on('short', () => handler(name, 'short')));
        this._unsubs.push(btn.on('long', () => handler(name, 'long')));
      });
    }

    // ---- Sorties -------------------------------------------------------
    setHeater(on)        { this._b.heater.set(on); }
    showTime(text, opts) { this._b.display.show(text, opts); }
    setAnnunciators(a)   { this._b.display.setAnnunciators(a); }
    setIndicator(on)     { this._b.indicator.set(on); }
    beep(ms, kind)       { this._b.buzzer.beep(ms, kind); }
    setModeLeds(mode) {
      Object.entries(this._b.modeLeds).forEach(([m, led]) => led.set(m === mode));
    }

    /** Trace de débogage sur le port UART. */
    trace(module, code, msg, level = 'info', data = undefined) {
      this._b.debug.write({ t: this.now(), module, code, msg, level, data });
    }

    /** Libère les interruptions (arrêt du logiciel). */
    detach() {
      this._unsubs.forEach((u) => u());
      this._unsubs = [];
    }
  }

  RR.sw.M6_HardwareInterface = M6_HardwareInterface;
})((window.RR = window.RR || {}));
