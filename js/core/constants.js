
(function (RR) {
  'use strict';

  RR.CONST = Object.freeze({
    LOOP_PERIOD_MS: 1000,     
    SOAK_MIN: 60,            
    KEEP_WARM_MIN: 240,       
    KEEP_WARM_TEMP: 75,      
    TEMP_CUTOFF: 135,          
    TEMP_RESUME: 130,         
    TEMP_ABS_LIMIT: 140,    
    REG_MARGIN: 2,             
    REG_TOLERANCE: 5,          
    DELAY_MIN: 15,            
    DELAY_MAX: 720,         
    DELAY_STEP: 15,           
    LONG_PRESS_MS: 2000,       
    DELAY_VALIDATE_MS: 5000,   
    BEEP_END_MS: 3000,         
    BEEP_CONFIRM_MS: 500,      
  });

  /** Phases du cuiseur (structure d'état tenue par M0). */
  RR.PHASE = Object.freeze({
    REPOS: 'REPOS',
    ATTENTE: 'ATTENTE',
    TREMPAGE: 'TREMPAGE',
    CUISSON: 'CUISSON',
    MAINTIEN: 'MAINTIEN',
  });

  RR.MODE = Object.freeze({
    AUCUN: 'AUCUN',
    RAPIDE: 'RAPIDE',
    NORMAL: 'NORMAL',
    LENT: 'LENT',
  });

  RR.MODE_LABEL = Object.freeze({
    AUCUN: 'Aucun', RAPIDE: 'Rapide', NORMAL: 'Normal', LENT: 'Lent',
  });

  RR.CURVES = Object.freeze({
    RAPIDE: [[0, 25], [12, 110], [17, 95], [22, 75]],
    NORMAL: [[0, 25], [8, 80], [16, 116], [24, 100], [30, 75]],
    LENT:   [[0, 25], [10, 70], [16, 104], [18, 104], [28, 95], [36, 75]],
  });

  /** Interpolation linéaire d'une courbe à l'instant `min` (minutes). */
  RR.interpolateCurve = function (curve, min) {
    if (min <= curve[0][0]) return curve[0][1];
    for (let i = 1; i < curve.length; i++) {
      const [x1, y1] = curve[i];
      if (min <= x1) {
        const [x0, y0] = curve[i - 1];
        return y0 + ((y1 - y0) * (min - x0)) / (x1 - x0);
      }
    }
    return curve[curve.length - 1][1];
  };

  /** Format H:MM de l'afficheur . */
  RR.formatHMM = function (minutes) {
    if (minutes == null || Number.isNaN(minutes)) return '-:--';
    const m = Math.max(0, Math.round(minutes));
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  };
})((window.RR = window.RR || {}));
