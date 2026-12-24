/**
 * HUD de droite : lectures, machine à états, activité des modules,
 * journal UART, missions et barre de couverture.
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};
  const { PHASE } = RR;

  const REFUSAL_TOASTS = {
    START_REFUSED_NO_MODE: ['Démarrage refusé', 'Aucun mode choisi : appuyez sur Rapide, Normal ou Lent.'],
    START_REFUSED_NO_POT: ['Démarrage refusé', 'Marmite absente : le capteur bloque le démarrage.'],
    PROG_REFUSED_NO_MODE: ['Programmation refusée', 'Choisissez d\'abord un mode.'],
    PROG_REFUSED_NO_POT: ['Programmation refusée', 'Marmite absente.'],
    DELAYED_REFUSED_NO_POT: ['Départ différé refusé', 'Marmite absente au déclenchement.'],
    POT_REMOVED_ABORT: ['Cycle interrompu', 'Marmite retirée : chauffage coupé, retour au repos.'],
    MODE_LOCKED: ['Mode verrouillé', 'Impossible de changer de mode pendant un cycle ou une programmation.'],
    DELAY_CANCELLED: ['Départ différé annulé', 'Appui long (≥ 2 s) détecté.'],
    TEMP_CUTOFF: ['Sécurité M3', 'Seuil de 135 °C atteint : chauffage coupé.'],
  };
  const SUCCESS_TOASTS = {
    DELAY_PROGRAMMED: 'Départ différé programmé',
    COOK_END: 'Cuisson terminée — maintien au chaud',
    WARM_END: 'Cycle complet terminé',
  };

  class HudView {
    constructor(sim, achievements, audio) {
      this.sim = sim;
      this.ach = achievements;
      this.audio = audio;
      this.verbose = false;
      this.$ = (id) => document.getElementById(id);
      this._buildMissions();
      this._bind();
      this._renderMissions();
    }

    _bind() {
      const b = this.sim.board;
      b.debug.on('trace', (e) => this._onTrace(e));
      b.power.on('power', (on) => this._log({ module: 'HW', level: on ? 'success' : 'warn', msg: on ? `Cuiseur branché (${b.power.market.voltage} V · ${b.power.market.frequency} Hz)` : 'Cuiseur débranché : mémoire perdue, chauffage hors tension' }));
      this.$('verboseLog').addEventListener('change', (e) => { this.verbose = e.target.checked; });
      this.ach.on('change', () => this._renderMissions());
      this.ach.on('unlock', (def, detail) => {
        RR.ui.toast('unlock', `Mission réussie · ${def.name}`, detail, 5200);
        this.audio.chime();
        const badge = this.$('tabBadge');
        badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop');
        const card = document.querySelector(`[data-mission="${def.id}"]`);
        if (card) { card.classList.add('just'); setTimeout(() => card.classList.remove('just'), 1800); }
      });
    }

    _onTrace(e) {
      const chip = document.querySelector(`[data-module="${e.module}"]`);
      if (chip) { chip.classList.remove('flash'); void chip.offsetWidth; chip.classList.add('flash'); }
      if (e.level !== 'debug' || this.verbose) this._log(e);
      if (REFUSAL_TOASTS[e.code]) {
        const [t, m] = REFUSAL_TOASTS[e.code];
        RR.ui.toast(e.code === 'TEMP_CUTOFF' ? 'danger' : 'warn', t, m);
        if (e.code.includes('REFUSED')) this.audio.refuse();
      }
      if (SUCCESS_TOASTS[e.code]) RR.ui.toast('success', SUCCESS_TOASTS[e.code], e.msg);
    }

    _log(e) {
      const ol = this.$('log');
      const li = document.createElement('li');
      li.className = `log__item log__item--${e.level || 'info'}`;
      const t = RR.ui.fmtClock(this.sim.simMs);
      li.innerHTML = `<span class="log__t"></span><span class="log__m"></span><span class="log__msg"></span>`;
      li.children[0].textContent = t;
      li.children[1].textContent = e.module;
      li.children[1].dataset.mod = e.module;
      li.children[2].textContent = e.msg;
      ol.prepend(li);
      while (ol.children.length > 150) ol.lastChild.remove();
    }

    _buildMissions() {
      const grid = this.$('missionsGrid');
      grid.innerHTML = '';
      this.ach.defs.forEach((d) => {
        const el = document.createElement('article');
        el.className = `mission mission--${d.cat.toLowerCase()}`;
        el.dataset.mission = d.id;
        el.innerHTML = `
          <div class="mission__top"><span class="mission__id">${d.id}</span><span class="mission__cat">${d.cat === 'EF' ? 'Fonctionnelle' : 'Non fonctionnelle'}</span><span class="mission__state"></span></div>
          <div class="mission__name">${d.name}</div>
          <div class="mission__how">${d.how}</div>
          <div class="mission__detail"></div>`;
        grid.appendChild(el);
      });
    }

    _renderMissions() {
      this.ach.defs.forEach((d) => {
        const el = document.querySelector(`[data-mission="${d.id}"]`);
        const u = this.ach.unlocked[d.id];
        const f = this.ach.failed[d.id];
        el.classList.toggle('done', !!u);
        el.classList.toggle('failed', !!f);
        el.querySelector('.mission__state').textContent = u ? 'Réussie' : f ? 'Échec' : 'À faire';
        el.querySelector('.mission__detail').textContent = u ? `✓ ${u.detail}` : (this.ach.progress[d.id] || '');
      });
      const n = this.ach.count, tot = this.ach.total;
      this.$('covText').textContent = `${n}/${tot}`;
      this.$('covBar').style.width = `${(n / tot) * 100}%`;
      this.$('missionsCount').textContent = `${n} / ${tot}`;
      this.$('tabBadge').textContent = n;
    }

    /** Rafraîchissement des lectures (≈ 10 fois par seconde). */
    update() {
      const sim = this.sim;
      const fw = sim.firmware;
      const b = sim.board;
      const s = fw ? fw.state : null;
      const T = sim.plant.temperature;

      this.$('simClock').textContent = RR.ui.fmtClock(sim.simMs);
      const spd = sim.effectiveSpeed;
      this.$('speedChip').textContent = sim.speed === 0 && !sim.settingDelay ? 'PAUSE' : `×${spd}${sim.settingDelay && sim.speed !== 1 ? ' (réglage)' : ''}`;

      this.$('roTemp').textContent = fw ? `${s.temperature.toFixed(1)}` : '—';
      this.$('roTemp').classList.toggle('hot', T >= 130);
      this.$('roSp').textContent = fw && fw.inCycle && fw.m2.setpoint != null ? fw.m2.setpoint.toFixed(1) : '—';
      const heatOn = b.heater.outputW > 0;
      this.$('roHeat').textContent = heatOn ? 'ON · 250 W' : 'OFF';
      this.$('roHeat').classList.toggle('on', heatOn);
      this.$('roMode').textContent = fw ? RR.MODE_LABEL[s.mode] : '—';
      this.$('roRemain').textContent = b.display.powered && b.display.text ? b.display.text : '—';
      const err = fw && fw.state.phase === PHASE.CUISSON ? fw.m2.maxError : null;
      this.$('roErr').textContent = err != null ? `${err.toFixed(1)}` : '—';
      this.$('roErr').classList.toggle('bad', err != null && err > RR.CONST.REG_TOLERANCE);

      // machine à états
      const phase = !fw ? 'OFF' : s.phase;
      document.querySelectorAll('[data-state]').forEach((n) => n.classList.toggle('active', n.dataset.state === phase));
      const setting = sim.settingDelay;
      document.querySelector('[data-state="REPOS"]').classList.toggle('sub', setting);

      // progression de la phase
      let pct = 0, cap = 'Le cuiseur est débranché — cliquez sur la prise murale';
      if (fw) {
        const now = b.clock.now();
        const e = fw.m2.running ? fw.m2.elapsedMin(now) : 0;
        switch (s.phase) {
          case PHASE.REPOS:
            cap = setting ? `Réglage du délai : ${RR.formatHMM(fw.m5.delay)} — validation dans ${Math.max(0, Math.ceil((RR.CONST.DELAY_VALIDATE_MS - (now - fw.m5.lastPress)) / 1000))} s`
              : s.mode === RR.MODE.AUCUN ? 'Prêt — choisissez un mode de cuisson' : `Prêt — mode ${RR.MODE_LABEL[s.mode]} · START pour lancer, + / − pour différer`;
            pct = 0; break;
          case PHASE.ATTENTE: {
            const tot = fw.m5.delay * 60000;
            pct = 1 - (fw.m5.triggerAt - now) / tot;
            cap = `Départ différé dans ${RR.formatHMM(s.compte_a_rebours)} · appui long sur + ou − pour annuler`;
            break;
          }
          case PHASE.TREMPAGE:
            pct = e / RR.CONST.SOAK_MIN;
            cap = `Trempage — ${Math.floor(e)} / 60 min · chauffage coupé`;
            break;
          case PHASE.CUISSON: {
            const d = RR.sw.M2_CycleManager.cookDurationMin(fw.m2.mode);
            pct = e / d;
            cap = `Cuisson ${RR.MODE_LABEL[fw.m2.mode]} — ${Math.floor(e)} / ${d} min · consigne ${fw.m2.setpoint ? fw.m2.setpoint.toFixed(0) : '—'} °C`;
            break;
          }
          case PHASE.MAINTIEN:
            pct = e / RR.CONST.KEEP_WARM_MIN;
            cap = `Maintien au chaud 75 °C — ${RR.formatHMM(e)} / 4:00`;
            break;
        }
      }
      this.$('phaseBar').style.width = `${Math.max(0, Math.min(1, pct)) * 100}%`;
      this.$('phaseCaption').textContent = cap;
    }
  }

  RR.ui.fmtClock = function (ms) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  RR.ui.HudView = HudView;
})((window.RR = window.RR || {}));
