/**
 * M2 — Module de gestion des étapes de cuisson.
 * FI-05 : séquence trempage (1 h) → cuisson (courbe du mode) →
 *         arrêt automatique du chauffage de cuisson → maintien (4 h).
 * FI-06 : régulation tout ou rien autour de la consigne (marge 2 °C, DC-06).
 * M2 ne commande jamais le chauffage : il émet une DEMANDE que M0 arbitre
 * avec M3 (FI-14).
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};
  const { PHASE, CONST } = RR;

  class M2_CycleManager {
    constructor(m6) {
      this.m6 = m6;
      /** Crochet de test (banc QA) : force la demande de chauffe pour vérifier EF9. */
      this.testForceHeat = false;
      this.reset();
    }

    reset() {
      this.phase = null;
      this.mode = null;
      this.phaseStart = 0;
      this.heatRequest = false;
      this.setpoint = null;
      this.maxError = 0;
    }

    // ---- Calculs statiques sur les courbes ----------------------------
    static cookDurationMin(mode) {
      const c = RR.CURVES[mode];
      return c[c.length - 1][0];
    }

    static totalDurationMin(mode) {
      return CONST.SOAK_MIN + M2_CycleManager.cookDurationMin(mode);
    }

    // ---- Séquencement --------------------------------------------------
    start(mode, now) {
      this.reset();
      this.mode = mode;
      this._enter(PHASE.TREMPAGE, now);
    }

    stop() {
      this.reset();
    }

    get running() { return this.phase !== null; }

    elapsedMin(now) { return (now - this.phaseStart) / 60000; }

    _enter(phase, now) {
      this.phase = phase;
      this.phaseStart = now;
      this.heatRequest = false;
      this.m6.trace('M2', 'PHASE', `Phase → ${phase}`, 'info', { phase });
    }

    /**
     * Appelé chaque seconde par M0.
     * @returns {string[]} événements : COOK_START, COOK_END, WARM_END
     */
    tick(now, temperature) {
      const events = [];
      if (!this.running) return events;
      const e = this.elapsedMin(now);

      switch (this.phase) {
        case PHASE.TREMPAGE:
          // DC-07 : aucune température de trempage exigée → pas de chauffe.
          this.setpoint = null;
          this.heatRequest = false;
          if (e >= CONST.SOAK_MIN) {
            this._enter(PHASE.CUISSON, now);
            this.maxError = 0;
            events.push('COOK_START');
            this.m6.trace('M2', 'COOK_START', `Trempage terminé (1 h) — cuisson ${RR.MODE_LABEL[this.mode]}`, 'success');
          }
          break;

        case PHASE.CUISSON: {
          const dur = M2_CycleManager.cookDurationMin(this.mode);
          if (e >= dur) {
            const maxErr = Math.round(this.maxError * 10) / 10;
            this._enter(PHASE.MAINTIEN, now); // arrêt auto du chauffage de cuisson (EF2)
            events.push('COOK_END');
            this.m6.trace('M2', 'COOK_END', `Fin de courbe : chauffage de cuisson coupé (écart max ${maxErr} °C)`, 'success', { maxErr });
            break;
          }
          this.setpoint = RR.interpolateCurve(RR.CURVES[this.mode], e);
          this._regulate(temperature);
          if (e >= 1) this.maxError = Math.max(this.maxError, Math.abs(temperature - this.setpoint));
          break;
        }

        case PHASE.MAINTIEN:
          if (e >= CONST.KEEP_WARM_MIN) {
            events.push('WARM_END');
            this.m6.trace('M2', 'WARM_END', 'Maintien au chaud terminé (4 h)', 'success');
            this.reset();
            break;
          }
          this.setpoint = CONST.KEEP_WARM_TEMP;
          this._regulate(temperature);
          break;
      }

      if (this.testForceHeat && (this.phase === PHASE.CUISSON || this.phase === PHASE.MAINTIEN)) {
        this.heatRequest = true;
      }
      return events;
    }

    /** FI-06 : tout ou rien avec hystérésis de ±1 °C (marge totale 2 °C). */
    _regulate(t) {
      const half = CONST.REG_MARGIN / 2;
      if (this.heatRequest) {
        if (t >= this.setpoint + half) this.heatRequest = false;
      } else if (t <= this.setpoint - half) {
        this.heatRequest = true;
      }
    }

    /** Temps restant du cycle en minutes (trempage + cuisson, 0 au maintien). */
    remainingMin(now) {
      if (!this.running) return 0;
      const e = this.elapsedMin(now);
      const cook = M2_CycleManager.cookDurationMin(this.mode);
      if (this.phase === PHASE.TREMPAGE) return Math.ceil(CONST.SOAK_MIN - e + cook);
      if (this.phase === PHASE.CUISSON) return Math.ceil(cook - e);
      return 0;
    }
  }

  RR.sw.M2_CycleManager = M2_CycleManager;
})((window.RR = window.RR || {}));
