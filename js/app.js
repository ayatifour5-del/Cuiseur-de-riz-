
(function (RR) {
  'use strict';

  const sim = new RR.sim.Simulator();
  const audio = new RR.ui.AudioEngine();
  const achievements = new RR.ui.Achievements(sim);
  const cooker = new RR.ui.CookerView(sim, audio);
  const hud = new RR.ui.HudView(sim, achievements, audio);
  const lab = new RR.ui.LabPanel(sim, cooker);
  const chart = new RR.ui.TelemetryChart(document.getElementById('chart'));
  const coach = new RR.ui.Coach(sim, () => { audio.tap(); sim.setSpeed(300); });

  window.riceOS = { sim, achievements }; 

  // ---------------------------------------------------------------- cuisine à l'échelle
  const wrap = document.getElementById('sceneWrap');
  const scene = document.getElementById('scene');

  const fit = () => {
    const w = wrap.clientWidth;
    scene.classList.toggle('compact', w < 720);
    if (w < 720) {
      const k = w / 680;
      scene.style.transform = `translate(${-190 * k}px, ${-30 * k}px) scale(${k})`;
      wrap.style.height = `${650 * k}px`;
    } else {
      const k = Math.min(1.2, w / 1000);
      scene.style.transform = `scale(${k})`;
      wrap.style.height = `${700 * k}px`;
    }
  };
  new ResizeObserver(fit).observe(wrap);
  fit();

  // ---------------------------------------------------------------- accueil
  const welcome = document.getElementById('bootScreen');
  document.getElementById('bootBtn').addEventListener('click', () => {
    audio.unlock();
    audio.welcome();
    welcome.classList.add('welcome--leave');
    setTimeout(() => welcome.remove(), 650);
  });

  // ---------------------------------------------------------------- onglets
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
      if (tab.dataset.tab === 'telemetrie') requestAnimationFrame(() => chart.draw(sim.samples, sim.simMs));
    });
  });

  // ---------------------------------------------------------------- sons d'interface

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button, label.check, .lid');
    if (!el || el.closest('.cooker-slot') || el.id === 'outlet' || el.dataset.sfx === 'none' || el.id === 'bootBtn') return;
    if (el.matches('label.check')) return; // géré au changement de la case
    audio.tap();
  });
  document.getElementById('faultForceHeat').addEventListener('change', (e) => audio.toggle(e.target.checked));
  document.getElementById('verboseLog').addEventListener('change', (e) => audio.toggle(e.target.checked));
  document.getElementById('powerSwitch').addEventListener('click', () => audio.toggle(true));

  // ---------------------------------------------------------------- son / ambiance
  const muteBtn = document.getElementById('muteBtn');
  muteBtn.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    muteBtn.setAttribute('aria-pressed', String(audio.muted));
    muteBtn.title = audio.muted ? 'Activer le son' : 'Couper le son';
  });
  const ambientBtn = document.getElementById('ambientBtn');
  ambientBtn.addEventListener('click', () => {
    audio.setAmbient(!audio.ambient);
    ambientBtn.setAttribute('aria-pressed', String(audio.ambient));
  });

  // ---------------------------------------------------------------- mode d'emploi
  const manual = document.getElementById('manual');
  const openManual = () => {
    achievements.noteManualOpened();
    if (typeof manual.showModal === 'function') manual.showModal(); else manual.setAttribute('open', '');
  };
  document.getElementById('manualBtn').addEventListener('click', openManual);
  document.getElementById('manualClose').addEventListener('click', () => manual.close());
  manual.addEventListener('click', (e) => { if (e.target === manual) manual.close(); });

  // ---------------------------------------------------------------- fenêtre du graphique
  document.querySelectorAll('[data-window]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chart.setWindow(Number(btn.dataset.window));
      document.querySelectorAll('[data-window]').forEach((x) => x.classList.toggle('active', x === btn));
    });
  });

  // ---------------------------------------------------------------- horloge murale

  const START_OF_DAY = (11 * 60 + 40) * 60;
  const hH = document.getElementById('clockH');
  const hM = document.getElementById('clockM');
  const hS = document.getElementById('clockS');
  const drawClock = () => {
    const s = START_OF_DAY + sim.simMs / 1000;
    hS.style.transform = `rotate(${(s % 60) * 6}deg)`;
    hM.style.transform = `rotate(${((s / 60) % 60) * 6}deg)`;
    hH.style.transform = `rotate(${((s / 3600) % 12) * 30}deg)`;
  };

  // ---------------------------------------------------------------- clavier
  const KEYMAP = {
    '1': 'RAPIDE', '2': 'NORMAL', '3': 'LENT',
    Enter: 'START', s: 'START', S: 'START',
    '+': 'PLUS', ArrowUp: 'PLUS', '=': 'PLUS',
    '-': 'MINUS', ArrowDown: 'MINUS', _: 'MINUS',
  };
  const typing = (e) => /input|textarea|select/i.test(e.target.tagName);
  window.addEventListener('keydown', (e) => {
    if (typing(e) || manual.open || e.repeat || document.getElementById('bootScreen')) return;
    const btn = KEYMAP[e.key];
    if (btn) { e.preventDefault(); audio.click(); sim.board.buttons[btn].press(); return; }
    if (e.key === 'm' || e.key === 'M') cooker.togglePot();
    if (e.key === 'l' || e.key === 'L') cooker.setLid(!cooker.lidOpen);
    if (e.key === 'p' || e.key === 'P') lab.togglePower();
    if (e.key === 'h' || e.key === 'H' || e.key === '?') openManual();
  });
  window.addEventListener('keyup', (e) => {
    const btn = KEYMAP[e.key];
    if (btn) sim.board.buttons[btn].release();
  });

  // ---------------------------------------------------------------- boucle
  let last = performance.now();
  let uiAcc = 0;
  function frame(now) {
    const dt = now - last;
    last = now;
    sim.frame(dt);
    cooker.update(dt);
    achievements.watch();
    drawClock();
    uiAcc += dt;
    if (uiAcc >= 90) {
      uiAcc = 0;
      hud.update();
      lab.update();
      coach.update();
      chart.draw(sim.samples, sim.simMs);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})((window.RR = window.RR || {}));
