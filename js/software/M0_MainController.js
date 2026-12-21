/**
 * M0 — Logiciel principal.
 * Coordonne les modules, tient la structure d'état du cuiseur (Conception §2.5)
 * et applique la règle de chauffage FI-14 :
 *   chauffage actif ⇔ marmite présente ∧ température sous le seuil
 *                     ∧ phase ∈ {Cuisson, Maintien} ∧ demande de M2.
 * FI-02 : démarrage d'un cycle (mode choisi + marmite en place).
 */
(function (RR) {
  'use strict';
  RR.sw = RR.sw || {};
  const { PHASE, MODE, CONST } = RR;

  class M0_MainController {
    constructor(board) {
      this.m6 = new RR.sw.M6_HardwareInterface(board);
      this.m1 = new RR.sw.M1_ModeSelector(this.m6);
      this.m2 = new RR.sw.M2_CycleManager(this.m6);
      this.m3 = new RR.sw.M3_SafetyModule(this.m6);
      this.m4 = new RR.sw.M4_DisplaySignal(this.m6);
      this.m5 = new RR.sw.M5_DelayedStart(this.m6);

      /** Structure de l'état du cuiseur (Conception §2.5). */
      this.state = {
        phase: PHASE.REPOS,
        mode: MODE.AUCUN,
        delai_programme: 0,
        temps_restant: 0,
        compte_a_rebours: 0,
        temperature: NaN,
        marmite_presente: false,
        chauffage_actif: false,
        indicateur_allume: false,
      };
    }

    // ------------------------------------------------------------------
    // Cycle de vie
    // ------------------------------------------------------------------
    boot() {
      this.m3.safeBoot();                 // FI-09 : chauffage coupé
      this.m6.trace('M0', 'BOOT', 'Logiciel RICE-OS v1.0 démarré — état REPOS', 'info');
      this.m4.lampTest();
      this.m6.onButtons((name, type) => this.onButton(name, type));
    }

    shutdown() {
      this.m6.detach();
    }

    get inCycle() {
      const p = this.state.phase;
      return p === PHASE.TREMPAGE || p === PHASE.CUISSON || p === PHASE.MAINTIEN;
    }

    // ------------------------------------------------------------------
    // Interruptions boutons (reçues via M6)
    // ------------------------------------------------------------------
    onButton(name, type) {
      const now = this.m6.now();
      const s = this.state;
      this.m6.trace('M6', 'BUTTON', `Bouton ${name} (${type === 'long' ? 'appui long' : 'appui bref'})`, 'debug');

      switch (name) {
        case 'RAPIDE':
        case 'NORMAL':
        case 'LENT':
          if (s.phase === PHASE.REPOS && this.m5.state === RR.sw.M5_DelayedStart.STATE.IDLE) {
            this.m1.select(name);
            s.mode = name;
          } else {
            this.m6.trace('M0', 'MODE_LOCKED', 'Choix du mode impossible pendant un cycle ou une programmation', 'warn');
          }
          break;

        case 'START':
          this.requestStart(now, 'manuel');
          break;

        case 'PLUS':
        case 'MINUS': {
          if (type === 'long') {
            if (this.m5.longPress() && s.phase === PHASE.ATTENTE) s.phase = PHASE.REPOS;
            break;
          }
          if (s.phase !== PHASE.REPOS) break; // + / − ignorés pendant un cycle ou l'attente
          this.m5.adjust(name === 'PLUS' ? 1 : -1, now, () => this._canProgram());
          break;
        }
      }
      this._refresh(now);
    }

    /** DC-02 : programmation autorisée si mode choisi et marmite en place. */
    _canProgram() {
      if (!this.m1.hasMode()) {
        this.m6.trace('M0', 'PROG_REFUSED_NO_MODE', 'Programmation refusée : aucun mode choisi', 'warn');
        return false;
      }
      if (!this.m3.checkPot('programmation')) {
        this.m6.trace('M0', 'PROG_REFUSED_NO_POT', 'Programmation refusée : marmite absente', 'warn');
        return false;
      }
      return true;
    }

    /** FI-02 : démarrage d'un cycle. DC-05 : refus silencieux (pas de bip). */
    requestStart(now, origin) {
      const s = this.state;
      if (s.phase !== PHASE.REPOS) {
        this.m6.trace('M0', 'START_IGNORED', 'START ignoré : cuiseur déjà occupé', 'debug');
        return false;
      }
      if (this.m5.state === RR.sw.M5_DelayedStart.STATE.SETTING) {
        this.m6.trace('M0', 'START_IGNORED', 'START ignoré : réglage du délai en cours (validation auto après 5 s)', 'warn');
        return false;
      }
      if (!this.m1.hasMode()) {
        this.m6.trace('M0', 'START_REFUSED_NO_MODE', 'Démarrage refusé : aucun mode choisi', 'warn');
        return false;
      }
      if (!this.m3.checkPot('démarrage')) {
        this.m6.trace('M0', origin === 'manuel' ? 'START_REFUSED_NO_POT' : 'DELAYED_REFUSED_NO_POT',
          'Démarrage refusé : marmite absente', 'warn');
        return false;
      }
      this.m2.start(this.m1.get(), now);
      s.phase = PHASE.TREMPAGE;
      this.m6.trace('M0', 'CYCLE_START', `Cycle ${RR.MODE_LABEL[s.mode]} lancé (${origin})`, 'success', { mode: s.mode, origin });
      return true;
    }

    // ------------------------------------------------------------------
    // Boucle de commande — appelée chaque seconde (DC-01)
    // ------------------------------------------------------------------
    loop() {
      const now = this.m6.now();
      const s = this.state;
      const M5S = RR.sw.M5_DelayedStart.STATE;

      // 1) Lecture des capteurs (M6)
      s.temperature = this.m6.readTemperature();
      s.marmite_presente = this.m6.isPotPresent();

      // 2) Départ différé (M5)
      const r = this.m5.tick(now);
      if (r === 'VALIDATE') {
        if (this.m3.checkPot('validation de la programmation')) {
          this.m5.confirm(now);
          s.phase = PHASE.ATTENTE;
          s.delai_programme = this.m5.delay;
          this.m4.signalConfirm();
        } else {
          this.m6.trace('M0', 'PROG_REFUSED_NO_POT', 'Programmation refusée : marmite absente', 'warn');
          this.m5.cancel('marmite absente');
        }
      } else if (r === 'TRIGGER') {
        this.m5.finish();
        s.phase = PHASE.REPOS;
        this.requestStart(now, 'départ différé');
      }

      // 3) DC-07 : marmite retirée en cours de cycle → arrêt, retour au repos
      if (this.inCycle && !s.marmite_presente) {
        this.m2.stop();
        s.phase = PHASE.REPOS;
        this.m6.trace('M0', 'POT_REMOVED_ABORT', 'Marmite retirée en cours de cycle : chauffage coupé, retour au repos', 'warn');
      }

      // 4) Séquencement et régulation (M2)
      if (this.inCycle) {
        const events = this.m2.tick(now, s.temperature);
        events.forEach((ev) => {
          if (ev === 'COOK_END') this.m4.signalEnd();
        });
        s.phase = this.m2.phase || PHASE.REPOS;
      }

      // 5) FI-14 : règle de chauffage (M3 prime sur M2)
      const allowed = this.m3.heatAllowed(s.temperature);
      const phaseOk = s.phase === PHASE.CUISSON || s.phase === PHASE.MAINTIEN;
      const heat = phaseOk && this.m2.heatRequest && s.marmite_presente && allowed;
      this.m6.setHeater(heat); // commande envoyée chaque seconde
      if (heat !== s.chauffage_actif) {
        this.m6.trace('M0', 'HEATER', `Chauffage ${heat ? 'ON' : 'OFF'}`, 'debug');
        s.chauffage_actif = heat;
      }

      // 6) Mise à jour des temps
      s.temps_restant = this.m2.remainingMin(now);
      s.compte_a_rebours = this.m5.state === M5S.WAITING ? this.m5.countdownMin(now) : 0;
      if (this.m5.state !== M5S.WAITING && s.phase === PHASE.ATTENTE) s.phase = PHASE.REPOS;

      this._refresh(now);
    }

    _refresh() {
      const s = this.state;
      s.indicateur_allume = this.inCycle;
      const setting = this.m5.state === RR.sw.M5_DelayedStart.STATE.SETTING ? this.m5.delay : null;
      this.m4.render(s, setting);
    }
  }

  RR.sw.M0_MainController = M0_MainController;
})((window.RR = window.RR || {}));
