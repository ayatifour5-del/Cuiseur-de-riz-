/**
 * Bulle d'aide contextuelle : guide la première utilisation pas à pas
 * (brancher → choisir un mode → Start → accélérer le temps).
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  class Coach {
    constructor(sim, onSpeedUp) {
      this.sim = sim;
      this.onSpeedUp = onSpeedUp;
      this.dismissed = false;
      this.el = document.getElementById('coach');
      this.step = document.getElementById('coachStep');
      this.text = document.getElementById('coachText');
      this.action = document.getElementById('coachAction');
      this._key = '';
      document.getElementById('coachClose').addEventListener('click', () => { this.dismissed = true; this.el.hidden = true; });
      this.action.addEventListener('click', () => this.onSpeedUp());
    }

    _show(key, place, step, html, action) {
      if (this._key === key) return;
      this._key = key;
      this.el.hidden = false;
      this.el.className = `coach coach--${place}`;
      this.step.textContent = step;
      this.text.innerHTML = html;
      this.action.hidden = !action;
      if (action) this.action.textContent = action;
    }

    _hide() {
      this._key = '';
      this.el.hidden = true;
    }

    update() {
      if (this.dismissed) return;
      const sim = this.sim;
      const fw = sim.firmware;
      if (!sim.board.power.isOn) return this._show('plug', 'outlet', 1, 'Branchez le cuiseur<small>Cliquez sur la prise murale.</small>');
      if (!fw) return this._hide();
      const s = fw.state;
      if (s.phase === RR.PHASE.REPOS && sim.settingDelay) return this._show('set', 'panel', '◷', 'Départ différé en réglage<small>+ / − pour ajuster, puis 5 s sans toucher pour valider.</small>');
      if (s.phase === RR.PHASE.REPOS && !sim.board.potSensor.present) return this._show('pot', 'panel', '!', 'Remettez la marmite<small>Ouvrez le couvercle et cliquez dans la cuve.</small>');
      if (s.phase === RR.PHASE.REPOS && s.mode === RR.MODE.AUCUN) return this._show('mode', 'panel', 2, 'Choisissez un mode<small>Rapide, Normal ou Lent, sur le panneau.</small>');
      if (s.phase === RR.PHASE.REPOS) return this._show('start', 'panel', 3, 'Appuyez sur Start<small>Ou sur + / − pour programmer un départ différé.</small>');
      if (sim.speed < 60) return this._show('speed', 'panel', 4, 'Le riz trempe pendant 1 h<small>Pas besoin d\'attendre : accélérez le temps.</small>', 'Accélérer ×300');
      return this._hide();
    }
  }

  RR.ui.Coach = Coach;
})((window.RR = window.RR || {}));
