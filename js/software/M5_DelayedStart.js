/**
 * M5 — Module de programmation du départ différé (EF11, demande CH-001).
 * FI-03 : réglage du délai avec + / − (15 min à 12 h, pas de 15 min),
 *         validation après 5 s sans appui (DC-02), confirmation sonore.
 * FI-04 : décompte jusqu'à 0 puis déclenchement ; annulation par appui
 *         long ≥ 2 s (DC-03) ou coupure d'alimentation.
 *
 * États internes : IDLE → SETTING → WAITING → (déclenchement) IDLE
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};
  const { CONST } = RR;

  const S = Object.freeze({ IDLE: 'IDLE', SETTING: 'SETTING', WAITING: 'WAITING' });

  class M5_DelayedStart {
    constructor(m6) {
      this.m6 = m6;
      this.state = S.IDLE;
      this.delay = 0;        // minutes
      this.lastPress = 0;    // ms horloge
      this.triggerAt = 0;    // ms horloge
    }

    /**
     * Appui bref sur + (dir = +1) ou − (dir = −1).
     * @param {() => boolean} canProgram  vérifie mode choisi + marmite (DC-02)
     * @returns {'REFUSED'|'ADJUSTED'|'IGNORED'}
     */
    adjust(dir, now, canProgram) {
      if (this.state === S.WAITING) return 'IGNORED';
      if (this.state === S.IDLE) {
        if (!canProgram()) return 'REFUSED';
        this.state = S.SETTING;
        this.delay = dir > 0 ? CONST.DELAY_MIN : CONST.DELAY_MAX;
      } else {
        this.delay = Math.min(CONST.DELAY_MAX, Math.max(CONST.DELAY_MIN, this.delay + dir * CONST.DELAY_STEP));
      }
      this.lastPress = now;
      this.m6.trace('M5', 'DELAY_ADJUST', `Délai réglé : ${RR.formatHMM(this.delay)}`, 'info', { delay: this.delay });
      return 'ADJUSTED';
    }

    /** Appui long : annule le réglage ou la programmation. */
    longPress() {
      if (this.state === S.IDLE) return false;
      this.cancel('appui long');
      return true;
    }

    cancel(reason) {
      if (this.state === S.IDLE) return;
      this.state = S.IDLE;
      this.delay = 0;
      this.m6.trace('M5', 'DELAY_CANCELLED', `Programmation annulée (${reason})`, 'warn', { reason });
    }

    /** @returns {'VALIDATE'|'TRIGGER'|null} */
    tick(now) {
      if (this.state === S.SETTING && now - this.lastPress >= CONST.DELAY_VALIDATE_MS) return 'VALIDATE';
      if (this.state === S.WAITING && now >= this.triggerAt) return 'TRIGGER';
      return null;
    }

    confirm(now) {
      this.state = S.WAITING;
      this.triggerAt = now + this.delay * 60000;
      this.m6.trace('M5', 'DELAY_PROGRAMMED', `Départ différé programmé dans ${RR.formatHMM(this.delay)}`, 'success', { delay: this.delay });
    }

    /** Fin du décompte : retour à IDLE, M0 tente le démarrage. */
    finish() {
      this.state = S.IDLE;
      this.m6.trace('M5', 'DELAY_ELAPSED', 'Délai écoulé : déclenchement du cycle', 'info');
    }

    countdownMin(now) {
      return Math.max(0, Math.ceil((this.triggerAt - now) / 60000));
    }
  }

  M5_DelayedStart.STATE = S;
  RR.sw.M5_DelayedStart = M5_DelayedStart;
})((window.RR = window.RR || {}));
