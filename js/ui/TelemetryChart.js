/**
 * Graphique de télémétrie : température mesurée, consigne (courbe du mode),
 * chauffe ON/OFF, seuil de coupure 135 °C et limite 140 °C.
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  const COLORS = {
    grid: 'rgba(60,70,90,0.08)',
    axis: 'rgba(80,90,110,0.7)',
    temp: '#ee8a2c',
    sp: '#4f74b8',
    heat: 'rgba(217,72,59,0.45)',
    cut: 'rgba(217,72,59,0.9)',
    limit: 'rgba(160,30,40,0.6)',
    warm: 'rgba(47,154,104,0.6)',
  };

  class TelemetryChart {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.windowMs = 40 * 60000;
      this.yMin = 0;
      this.yMax = 160;
      this._resize();
      window.addEventListener('resize', () => this._resize());
    }

    _resize() {
      const r = this.canvas.getBoundingClientRect();
      if (r.width === 0) return; // onglet masqué
      const dpr = window.devicePixelRatio || 1;
      this.w = Math.max(200, r.width);
      this.h = Math.max(120, r.height);
      this.canvas.width = this.w * dpr;
      this.canvas.height = this.h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setWindow(min) { this.windowMs = min * 60000; }

    draw(samples, nowMs) {
      if (this.canvas.getBoundingClientRect().width !== this.w) this._resize();
      if (!this.w || this.canvas.offsetParent === null) return;
      const { ctx, w, h } = this;
      const padL = 30, padR = 8, padT = 8, padB = 18;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const t0 = Math.max(0, nowMs - this.windowMs);
      const t1 = Math.max(this.windowMs, nowMs);
      const X = (t) => padL + ((t - t0) / (t1 - t0)) * pw;
      const Y = (v) => padT + (1 - (v - this.yMin) / (this.yMax - this.yMin)) * ph;

      ctx.clearRect(0, 0, w, h);
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textBaseline = 'middle';

      // grille horizontale
      for (let v = 0; v <= 160; v += 20) {
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(w - padR, Y(v)); ctx.stroke();
        ctx.fillStyle = COLORS.axis;
        ctx.textAlign = 'right';
        ctx.fillText(String(v), padL - 5, Y(v));
      }
      // grille verticale (toutes les 5 min)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const step = this.windowMs > 60 * 60000 ? 30 * 60000 : 5 * 60000;
      for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) {
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(X(t), padT); ctx.lineTo(X(t), padT + ph); ctx.stroke();
        ctx.fillStyle = COLORS.axis;
        const mm = Math.round(t / 60000);
        ctx.fillText(`${Math.floor(mm / 60)}h${String(mm % 60).padStart(2, '0')}`, X(t), padT + ph + 4);
      }

      // seuils
      const hline = (v, color, dash, label, left = false) => {
        ctx.strokeStyle = color; ctx.setLineDash(dash); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(w - padR, Y(v)); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = color; ctx.textAlign = left ? 'left' : 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText(label, left ? padL + 4 : w - padR - 2, Y(v) - 1);
      };
      hline(RR.CONST.TEMP_ABS_LIMIT, COLORS.limit, [2, 3], '140 °C limite', true);
      hline(RR.CONST.TEMP_CUTOFF, COLORS.cut, [6, 4], '135 °C coupure');
      hline(RR.CONST.KEEP_WARM_TEMP, COLORS.warm, [3, 5], '75 °C maintien');

      const vis = samples.filter((s) => s.t >= t0 - 10000);
      if (vis.length < 2) return;

      // bande de chauffe
      ctx.fillStyle = COLORS.heat;
      for (let i = 1; i < vis.length; i++) {
        if (vis[i].heat) ctx.fillRect(X(vis[i - 1].t), padT + ph - 5, Math.max(1, X(vis[i].t) - X(vis[i - 1].t)), 5);
      }

      // température mesurée (avec halo)
      ctx.strokeStyle = COLORS.temp; ctx.lineWidth = 2.2;
      ctx.shadowColor = 'rgba(238,138,44,0.35)'; ctx.shadowBlur = 6;
      ctx.beginPath();
      vis.forEach((s, i) => (i ? ctx.lineTo(X(s.t), Y(s.T)) : ctx.moveTo(X(s.t), Y(s.T))));
      ctx.stroke();
      ctx.shadowBlur = 0;

      // consigne
      ctx.strokeStyle = COLORS.sp; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let pen = false;
      vis.forEach((s) => {
        if (s.sp == null) { pen = false; return; }
        if (!pen) { ctx.moveTo(X(s.t), Y(s.sp)); pen = true; } else ctx.lineTo(X(s.t), Y(s.sp));
      });
      ctx.stroke(); ctx.setLineDash([]);

      const last = vis[vis.length - 1];
      ctx.fillStyle = COLORS.temp;
      ctx.beginPath(); ctx.arc(X(last.t), Y(last.T), 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  RR.ui.TelemetryChart = TelemetryChart;
})((window.RR = window.RR || {}));
