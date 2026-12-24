/**
 * M1 — Module de choix des modes de cuisson.
 * FI-01 : mémorise le mode choisi (Rapide, Normal ou Lent).
 * Aucun cycle ne démarre sans mode choisi (EF1).
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};

  class M1_ModeSelector {
    constructor(m6) {
      this.m6 = m6;
      this.mode = RR.MODE.AUCUN;
    }

    select(mode) {
      if (!RR.CURVES[mode]) return false;
      this.mode = mode;
      this.m6.setModeLeds(mode);
      this.m6.trace('M1', 'MODE_SELECTED', `Mode ${RR.MODE_LABEL[mode]} mémorisé`, 'info', { mode });
      return true;
    }

    get() { return this.mode; }

    hasMode() { return this.mode !== RR.MODE.AUCUN; }
  }

  RR.sw.M1_ModeSelector = M1_ModeSelector;
})((window.RR = window.RR || {}));
