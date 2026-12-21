/**
 * Afficheur 7 segments, format H:MM (DC-04), avec pictogrammes
 * (trempage, cuisson, maintien, départ différé).
 * Le constituant mémorise ce qui est affiché ; la vue (UI) le dessine.
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  const BLANK_ANN = Object.freeze({ soak: false, cook: false, warm: false, delay: false });

  class SevenSegmentDisplay extends RR.hw.HardwareComponent {
    constructor() {
      super('display', 'Afficheur 7 segments H:MM');
      this.text = '';
      this.blink = false;
      this.annunciators = { ...BLANK_ANN };
      this.writeCount = 0;
    }

    /** Écrit un texte H:MM (ex. '1:22', '-:--', '88:88'). */
    show(text, { blink = false } = {}) {
      if (!this.powered) return;
      this.text = text;
      this.blink = blink;
      this.writeCount++;
      this.emit('change', this);
    }

    setAnnunciators(ann) {
      if (!this.powered) return;
      this.annunciators = { ...BLANK_ANN, ...ann };
      this.emit('change', this);
    }

    onPowerChange(on) {
      if (!on) {
        this.text = '';
        this.blink = false;
        this.annunciators = { ...BLANK_ANN };
      }
    }
  }

  RR.hw.SevenSegmentDisplay = SevenSegmentDisplay;
})((window.RR = window.RR || {}));
