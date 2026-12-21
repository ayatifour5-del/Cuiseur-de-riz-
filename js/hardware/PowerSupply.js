/**
 * Alimentation secteur — ENF Compatibilité.
 * Deux marchés : Amérique (110 V, 60 Hz) et Asie (220 V, 50 ou 60 Hz), 250 W.
 * La tension et la puissance sont gérées par le matériel ; le logiciel est
 * unique et n'utilise pas la fréquence du secteur (Conception §2.1).
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  const MARKETS = Object.freeze({
    AMERIQUE: { id: 'AMERIQUE', label: 'Amérique', region: 'AMERIQUE', voltage: 110, frequency: 60, power: 250 },
    ASIE_50:  { id: 'ASIE_50',  label: 'Asie',     region: 'ASIE',     voltage: 220, frequency: 50, power: 250 },
    ASIE_60:  { id: 'ASIE_60',  label: 'Asie',     region: 'ASIE',     voltage: 220, frequency: 60, power: 250 },
  });

  class PowerSupply extends RR.EventEmitter {
    constructor(marketId = 'AMERIQUE') {
      super();
      this.market = MARKETS[marketId];
      this._on = false;
      this.cutCount = 0;
    }

    get isOn() { return this._on; }

    /** Changer de marché = changer de cordon : uniquement débranché. */
    setMarket(marketId) {
      if (this._on) throw new Error('Débranchez le cuiseur avant de changer de configuration secteur.');
      if (!MARKETS[marketId]) throw new Error(`Marché inconnu : ${marketId}`);
      this.market = MARKETS[marketId];
      this.emit('market', this.market);
    }

    plug() {
      if (this._on) return;
      this._on = true;
      this.emit('power', true);
    }

    /** Coupure d'alimentation (ENF Robustesse). */
    unplug() {
      if (!this._on) return;
      this._on = false;
      this.cutCount++;
      this.emit('power', false);
    }
  }

  PowerSupply.MARKETS = MARKETS;
  RR.hw.PowerSupply = PowerSupply;
})((window.RR = window.RR || {}));
