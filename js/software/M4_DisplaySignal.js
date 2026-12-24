/**
 * M4 — Module d'affichage et de signalisation.
 * FI-10 : calcule et affiche le temps restant (compte à rebours en attente).
 * FI-11 : indicateur d'opération allumé en trempage, cuisson et maintien.
 * FI-12 : signaux sonores (fin 3 s, confirmation 0,5 s — DC-04).
 * L'afficheur n'est réécrit qu'au changement de valeur, donc à chaque
 * changement de minute (DC-01, ENF Performance).
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};
  const { PHASE, CONST } = RR;

  class M4_DisplaySignal {
    constructor(m6) {
      this.m6 = m6;
      this._lastText = null;
      this._lastBlink = null;
      this._lastAnn = '';
      this._lastIndicator = null;
    }

    /** Test des segments au démarrage. */
    lampTest() {
      this.m6.showTime('00:00');
      this.m6.setAnnunciators({ soak: true, cook: true, warm: true, delay: true });
      this._lastText = '00:00';
      this._lastAnn = '';
    }

    /**
     * @param {object} s       structure d'état de M0
     * @param {number|null} settingDelay  délai en cours de réglage (clignote)
     */
    render(s, settingDelay) {
      let text;
      let blink = false;

      switch (s.phase) {
        case PHASE.REPOS:
          if (settingDelay != null) {
            text = RR.formatHMM(settingDelay);
            blink = true;
          } else if (s.mode === RR.MODE.AUCUN) {
            text = '-:--';
          } else {
            text = RR.formatHMM(RR.sw.M2_CycleManager.totalDurationMin(s.mode));
          }
          break;
        case PHASE.ATTENTE:
          text = RR.formatHMM(s.compte_a_rebours);
          break;
        case PHASE.TREMPAGE:
        case PHASE.CUISSON:
          text = RR.formatHMM(s.temps_restant);
          break;
        case PHASE.MAINTIEN:
          text = '0:00'; // DC-04
          break;
        default:
          text = '-:--';
      }

      if (text !== this._lastText || blink !== this._lastBlink) {
        this.m6.showTime(text, { blink });
        const counting = s.phase === PHASE.TREMPAGE || s.phase === PHASE.CUISSON || s.phase === PHASE.ATTENTE;
        if (counting && this._lastText !== null) {
          this.m6.trace('M4', 'DISPLAY_MINUTE', `Afficheur mis à jour : ${text}`, 'debug', { text });
        }
        this._lastText = text;
        this._lastBlink = blink;
      }

      const ann = {
        soak: s.phase === PHASE.TREMPAGE,
        cook: s.phase === PHASE.CUISSON,
        warm: s.phase === PHASE.MAINTIEN,
        delay: s.phase === PHASE.ATTENTE || settingDelay != null,
      };
      const key = JSON.stringify(ann);
      if (key !== this._lastAnn) {
        this.m6.setAnnunciators(ann);
        this._lastAnn = key;
      }

      if (s.indicateur_allume !== this._lastIndicator) {
        this.m6.setIndicator(s.indicateur_allume);
        this.m6.trace('M4', 'INDICATOR', `Indicateur d'opération ${s.indicateur_allume ? 'allumé' : 'éteint'}`, 'debug');
        this._lastIndicator = s.indicateur_allume;
      }
    }

    signalEnd() {
      this.m6.beep(CONST.BEEP_END_MS, 'end');
      this.m6.trace('M4', 'BEEP_END', 'Signal sonore de fin de cuisson (3 s)', 'success');
    }

    signalConfirm() {
      this.m6.beep(CONST.BEEP_CONFIRM_MS, 'confirm');
      this.m6.trace('M4', 'BEEP_CONFIRM', 'Signal de confirmation de la programmation (0,5 s)', 'info');
    }
  }

  RR.sw.M4_DisplaySignal = M4_DisplaySignal;
})((window.RR = window.RR || {}));
