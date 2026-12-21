/**
 * Carte électronique du cuiseur : assemble tous les constituants physiques
 * (Conception §2.2) et distribue l'alimentation.
 */
(function (RR) {
  'use strict';
  RR.hw = RR.hw || {};

  /**
   * @param {{plant: object, market?: string, firmwareFactory: Function}} cfg
   */
  RR.hw.createBoard = function ({ plant, market = 'AMERIQUE', firmwareFactory }) {
    const hw = RR.hw;
    const board = {
      power: new hw.PowerSupply(market),
      clock: new hw.SystemClock(),
      tempSensor: new hw.TemperatureSensor(plant),
      potSensor: new hw.PotSensor(),
      heater: new hw.HeatingElement(250),
      display: new hw.SevenSegmentDisplay(),
      indicator: new hw.OperationIndicator(),
      buzzer: new hw.Buzzer(),
      debug: new hw.DebugPort(),
      modeLeds: {
        RAPIDE: new hw.Led('led-rapide', 'Voyant mode Rapide'),
        NORMAL: new hw.Led('led-normal', 'Voyant mode Normal'),
        LENT: new hw.Led('led-lent', 'Voyant mode Lent'),
      },
      buttons: {
        RAPIDE: new hw.PushButton('btn-rapide', 'Mode Rapide'),
        NORMAL: new hw.PushButton('btn-normal', 'Mode Normal'),
        LENT: new hw.PushButton('btn-lent', 'Mode Lent'),
        START: new hw.PushButton('btn-start', 'Démarrage'),
        PLUS: new hw.PushButton('btn-plus', 'Bouton +', { supportsLong: true }),
        MINUS: new hw.PushButton('btn-minus', 'Bouton −', { supportsLong: true }),
      },
    };
    board.cpu = new hw.ProcessingUnit(board, firmwareFactory);

    /** Tous les constituants alimentés, sauf l'unité de traitement. */
    const peripherals = [
      board.clock, board.tempSensor, board.potSensor, board.heater,
      board.display, board.indicator, board.buzzer, board.debug,
      ...Object.values(board.modeLeds), ...Object.values(board.buttons),
    ];

    board.power.on('power', (on) => {
      if (on) {
        peripherals.forEach((c) => c.setPowered(true));
        board.cpu.setPowered(true); // le logiciel démarre en dernier
      } else {
        board.cpu.setPowered(false); // le logiciel s'arrête en premier
        peripherals.forEach((c) => c.setPowered(false));
      }
    });

    board.components = [board.cpu, ...peripherals];
    return board;
  };
})((window.RR = window.RR || {}));
