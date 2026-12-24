/**
 * Missions : chaque exigence (EF1…EF11, ENF) devient un « succès »
 * débloqué quand elle est démontrée sur le simulateur.
 * Les preuves viennent uniquement de la trace UART du logiciel et
 * de l'observation des constituants (comme un banc de test QA).
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  const DEFS = [
    { id: 'EF1', cat: 'EF', name: 'Démarrage d\'un cycle', how: 'Choisir Rapide, Normal ou Lent puis START. Sans mode, le démarrage est refusé.' },
    { id: 'EF2', cat: 'EF', name: 'Arrêt automatique', how: 'Laisser une cuisson arriver au bout de sa courbe (×300 conseillé).' },
    { id: 'EF3', cat: 'EF', name: 'Trempage 1 h', how: 'Tout cycle commence par 1 h de trempage, chauffage coupé.' },
    { id: 'EF4', cat: 'EF', name: 'Maintien au chaud 4 h', how: 'Après la cuisson : 4 h à 75 °C, puis arrêt complet.' },
    { id: 'EF5', cat: 'EF', name: 'Temps restant', how: 'Observer l\'afficheur décroître pendant le cycle.' },
    { id: 'EF6', cat: 'EF', name: 'Indicateur d\'opération', how: 'Voyant allumé pendant le cycle, éteint au retour au repos.' },
    { id: 'EF7', cat: 'EF', name: 'Détection de la marmite', how: 'Retirer la marmite puis appuyer sur START.' },
    { id: 'EF8', cat: 'EF', name: 'Signal sonore de fin', how: 'Atteindre la fin de la cuisson : 3 s de bips.' },
    { id: 'EF9', cat: 'EF', name: 'Limite de température', how: 'Pendant la cuisson, cocher « Forcer la chauffe » : M3 coupe à 135 °C.' },
    { id: 'EF10', cat: 'EF', name: 'Régulation de la cuisson', how: 'Terminer une cuisson avec un écart ≤ 5 °C par rapport à la courbe.' },
    { id: 'EF11', cat: 'EF', name: 'Départ différé', how: 'Mode + marmite, puis + / − ; validation après 5 s ; laisser le délai expirer.' },
    { id: 'SEC', cat: 'ENF', name: 'Sécurité', how: 'Valider EF7 et EF9 sans que la température dépasse jamais 140 °C.' },
    { id: 'ROB', cat: 'ENF', name: 'Robustesse', how: 'Débrancher pendant un cycle ou une attente, puis rebrancher.' },
    { id: 'COMP', cat: 'ENF', name: 'Compatibilité', how: 'Lancer un cycle en config Amérique ET en config Asie.' },
    { id: 'PERF', cat: 'ENF', name: 'Performance', how: 'Afficheur rafraîchi à chaque minute (3 mises à jour).' },
    { id: 'ACC', cat: 'ENF', name: 'Accessibilité', how: 'État visible (voyant EF6) et audible (signal EF8).' },
    { id: 'ERGO', cat: 'ENF', name: 'Ergonomie', how: 'Démarrer un cycle sans aide. Bonus si le manuel n\'a pas été ouvert.' },
  ];

  class Achievements extends RR.EventEmitter {
    constructor(sim) {
      super();
      this.sim = sim;
      this.defs = DEFS;
      this.unlocked = {};
      this.progress = {};
      this.failed = {};
      this.modesUsed = new Set();
      this.regionsUsed = new Set();
      this.displayUpdates = 0;
      this.manualOpened = false;
      this.phaseAtCut = null;
      this._wasIndicatorOn = false;

      const b = sim.board;
      b.debug.on('trace', (e) => this._onTrace(e));
      b.indicator.on('change', (l) => {
        if (this._wasIndicatorOn && !l.isOn && l.powered) this.unlock('EF6', 'Allumé pendant le cycle puis éteint au repos');
        if (l.powered) this._wasIndicatorOn = l.isOn;
        this._checkAcc();
      });
      b.buzzer.on('beep', ({ kind }) => {
        if (kind === 'end') { this.unlock('EF8', 'Signal de 3 s émis en fin de cuisson'); this._checkAcc(); }
      });
      b.power.on('power', (on) => {
        if (!on) {
          const fw = sim.firmware;
          // le logiciel est déjà arrêté : on garde la dernière phase observée
          this.phaseAtCut = this._lastPhase;
        }
      });
    }

    get count() { return Object.keys(this.unlocked).length; }

    get total() { return DEFS.length; }

    noteManualOpened() { this.manualOpened = true; }

    /** Appelé à chaque image : surveille la limite absolue de 140 °C. */
    watch() {
      const fw = this.sim.firmware;
      if (fw) this._lastPhase = fw.state.phase;
      if (this.sim.maxTemp >= RR.CONST.TEMP_ABS_LIMIT && !this.failed.SEC) {
        this.failed.SEC = true;
        this._setProgress('SEC', `ÉCHEC : ${this.sim.maxTemp.toFixed(1)} °C mesurés`);
      }
    }

    unlock(id, detail) {
      if (this.unlocked[id] || this.failed[id]) return;
      this.unlocked[id] = { detail, at: this.sim.simMs };
      this.emit('unlock', DEFS.find((d) => d.id === id), detail);
      this.emit('change');
    }

    _setProgress(id, text) {
      this.progress[id] = text;
      this.emit('change');
    }

    _checkAcc() {
      if (this.unlocked.EF6 && this.unlocked.EF8) this.unlock('ACC', 'Voyant d\'opération + signal sonore');
    }

    _checkSec() {
      if (this.unlocked.EF7 && this.unlocked.EF9 && this.sim.maxTemp < RR.CONST.TEMP_ABS_LIMIT) {
        this.unlock('SEC', `Température max observée : ${this.sim.maxTemp.toFixed(1)} °C`);
      } else if (!this.unlocked.SEC && !this.failed.SEC) {
        this._setProgress('SEC', `${this.unlocked.EF7 ? '✓' : '○'} EF7 · ${this.unlocked.EF9 ? '✓' : '○'} EF9`);
      }
    }

    _onTrace(e) {
      const market = this.sim.board.power.market;
      switch (e.code) {
        case 'CYCLE_START': {
          this.modesUsed.add(e.data.mode);
          const modes = ['RAPIDE', 'NORMAL', 'LENT'].map((m) => (this.modesUsed.has(m) ? '✓' : '○') + RR.MODE_LABEL[m]).join(' ');
          this.unlock('EF1', `Cycle ${RR.MODE_LABEL[e.data.mode]} démarré`);
          this._setProgress('EF1', modes);
          this.regionsUsed.add(market.region);
          if (this.regionsUsed.size >= 2) this.unlock('COMP', 'Cycles lancés en 110 V/60 Hz et en 220 V');
          else this._setProgress('COMP', `${this.regionsUsed.has('AMERIQUE') ? '✓' : '○'} Amérique · ${this.regionsUsed.has('ASIE') ? '✓' : '○'} Asie`);
          this.unlock('ERGO', this.manualOpened ? 'Cycle démarré' : 'Cycle démarré sans ouvrir le manuel ⚡');
          if (e.data.origin === 'départ différé') this.unlock('EF11', 'Programmé, décompté puis déclenché automatiquement');
          break;
        }
        case 'START_REFUSED_NO_POT':
        case 'PROG_REFUSED_NO_POT':
        case 'DELAYED_REFUSED_NO_POT':
          this.unlock('EF7', 'Démarrage refusé sans marmite');
          this._checkSec();
          break;
        case 'COOK_START':
          this.unlock('EF3', '1 h de trempage effectuée avant la cuisson');
          break;
        case 'COOK_END': {
          this.unlock('EF2', 'Chauffage de cuisson coupé en fin de courbe');
          const err = e.data.maxErr;
          if (err <= RR.CONST.REG_TOLERANCE && !this.sim.firmware.m2.testForceHeat) this.unlock('EF10', `Écart max mesuré : ${err} °C (≤ 5 °C)`);
          else this._setProgress('EF10', `Dernier écart : ${err} °C — refaire sans défaut injecté`);
          break;
        }
        case 'WARM_END':
          this.unlock('EF4', '4 h de maintien puis arrêt');
          break;
        case 'DISPLAY_MINUTE':
          this.displayUpdates++;
          this.unlock('EF5', 'L\'afficheur décroît minute par minute');
          if (this.displayUpdates >= 3) this.unlock('PERF', 'Mise à jour à chaque changement de minute');
          else this._setProgress('PERF', `${this.displayUpdates}/3 mises à jour`);
          break;
        case 'TEMP_CUTOFF':
          this.unlock('EF9', `Coupure à ${RR.CONST.TEMP_CUTOFF} °C par M3`);
          this._checkSec();
          break;
        case 'DELAY_PROGRAMMED':
          if (!this.unlocked.EF11) this._setProgress('EF11', 'Programmé ✓ — attendre la fin du délai');
          break;
        case 'SAFE_BOOT':
          if (this.phaseAtCut && this.phaseAtCut !== RR.PHASE.REPOS) {
            this.unlock('ROB', `Coupure pendant ${this.phaseAtCut} → reprise au repos, chauffage coupé`);
          }
          this.phaseAtCut = null;
          break;
      }
    }
  }

  RR.ui.Achievements = Achievements;
})((window.RR = window.RR || {}));
