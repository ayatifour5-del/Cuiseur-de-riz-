/**
 * M3 — Module de sécurité. Il prime sur toute demande de chauffage.
 * FI-07 : coupe le chauffage dès 135 °C, reprise seulement sous 130 °C (DC-06).
 * FI-08 : détecte la marmite (démarrage, programmation, déclenchement).
 * FI-09 : reprise en état sûr après coupure d'alimentation.
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};
  const { CONST } = RR;

  class M3_SafetyModule {
    constructor(m6) {
      this.m6 = m6;
      this.overTemp = false;
    }

    /** FI-09 : appelé au démarrage du logiciel. */
    safeBoot() {
      this.m6.setHeater(false);
      this.overTemp = false;
      this.m6.trace('M3', 'SAFE_BOOT', 'Démarrage en état sûr : chauffage coupé, repos, aucune programmation', 'success');
    }

    /** FI-08 : vérifie la marmite pour un contexte donné. */
    checkPot(context) {
      const present = this.m6.isPotPresent();
      if (!present) this.m6.trace('M3', 'POT_ABSENT', `Marmite absente (${context})`, 'warn', { context });
      return present;
    }

    /** FI-07 : autorisation de chauffer selon la température (bascule à hystérésis). */
    heatAllowed(temperature) {
      if (Number.isNaN(temperature)) return false; // capteur invalide → sûr
      if (!this.overTemp && temperature >= CONST.TEMP_CUTOFF) {
        this.overTemp = true;
        this.m6.trace('M3', 'TEMP_CUTOFF', `Seuil ${CONST.TEMP_CUTOFF} °C atteint (${temperature.toFixed(1)} °C) : chauffage interdit`, 'warn', { temperature });
      } else if (this.overTemp && temperature < CONST.TEMP_RESUME) {
        this.overTemp = false;
        this.m6.trace('M3', 'TEMP_RESUME', `Redescente sous ${CONST.TEMP_RESUME} °C : chauffage de nouveau autorisé`, 'info');
      }
      return !this.overTemp;
    }
  }

  RR.sw.M3_SafetyModule = M3_SafetyModule;
})((window.RR = window.RR || {}));
