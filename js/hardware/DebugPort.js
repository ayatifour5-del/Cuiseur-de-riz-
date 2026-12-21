/**
 * Port de débogage série (UART). Le logiciel y écrit sa trace via M6.
 * Sur le vrai produit, il serait relié au banc d'essai de l'assurance qualité ;
 * ici, le simulateur l'affiche dans le journal.
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  class DebugPort extends RR.hw.HardwareComponent {
    constructor() {
      super('uart', 'Port de débogage UART');
    }

    /** @param {{t:number, module:string, code:string, msg:string, level:string, data?:object}} entry */
    write(entry) {
      if (this.powered) this.emit('trace', entry);
    }
  }

  RR.hw.DebugPort = DebugPort;
})((window.RR = window.RR || {}));
