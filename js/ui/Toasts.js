/**
 * Notifications façon jeu vidéo (succès débloqué, refus, alertes).
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  const ICONS = { success: '✓', warn: '!', info: 'i', unlock: '★', danger: '✕' };

  RR.ui.toast = function (type, title, msg, ttl = 4200) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.innerHTML = `<div class="toast__icon">${ICONS[type] || '●'}</div>
      <div class="toast__body"><div class="toast__title"></div><div class="toast__msg"></div></div>`;
    el.querySelector('.toast__title').textContent = title;
    el.querySelector('.toast__msg').textContent = msg || '';
    host.prepend(el);
    while (host.children.length > 3) host.lastChild.remove();
    setTimeout(() => el.classList.add('toast--out'), ttl);
    setTimeout(() => el.remove(), ttl + 450);
  };
})((window.RR = window.RR || {}));
