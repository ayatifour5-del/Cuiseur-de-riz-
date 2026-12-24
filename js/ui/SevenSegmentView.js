/**
 * Dessine l'afficheur 7 segments en SVG (4 chiffres + deux-points).
 * Vue pure : elle reflète l'état du constituant SevenSegmentDisplay.
 */
(function (RR) {
  'use strict';
  RR.ui = RR.ui || {};

  const NS = 'http://www.w3.org/2000/svg';
  const MAP = {
    0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg',
    6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '',
  };

  const T = 7, L = 30, X0 = 5, Y0 = 5;
  const hseg = (x, y, l) => [[x, y], [x + T / 2, y - T / 2], [x + l - T / 2, y - T / 2], [x + l, y], [x + l - T / 2, y + T / 2], [x + T / 2, y + T / 2]].map((p) => p.join(',')).join(' ');
  const vseg = (x, y, l) => [[x, y], [x + T / 2, y + T / 2], [x + T / 2, y + l - T / 2], [x, y + l], [x - T / 2, y + l - T / 2], [x - T / 2, y + T / 2]].map((p) => p.join(',')).join(' ');
  const POLY = {
    a: hseg(X0 + 1, Y0, L - 2), g: hseg(X0 + 1, Y0 + L, L - 2), d: hseg(X0 + 1, Y0 + 2 * L, L - 2),
    f: vseg(X0, Y0 + 1, L - 2), b: vseg(X0 + L, Y0 + 1, L - 2),
    e: vseg(X0, Y0 + L + 1, L - 2), c: vseg(X0 + L, Y0 + L + 1, L - 2),
  };

  class SevenSegmentView {
    constructor(svg) {
      this.svg = svg;
      svg.setAttribute('viewBox', '0 0 204 72');
      this.digits = [];
      [6, 50, 108, 152].forEach((x) => {
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('transform', `translate(${x + 10},0) skewX(-8)`);
        const segs = {};
        Object.keys(POLY).forEach((k) => {
          const p = document.createElementNS(NS, 'polygon');
          p.setAttribute('points', POLY[k]);
          p.setAttribute('class', 'seg');
          g.appendChild(p);
          segs[k] = p;
        });
        svg.appendChild(g);
        this.digits.push(segs);
      });
      this.colon = [[103, 25], [99, 49]].map(([cx, cy]) => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', 4.2);
        c.setAttribute('class', 'seg');
        svg.appendChild(c);
        return c;
      });
    }

    /** @param {string} text  ex. '1:22', '12:00', '-:--' ; '' = éteint */
    render(text, blink) {
      let chars = ['', '', '', ''];
      let colon = false;
      if (text) {
        const [hh = '', mm = ''] = text.split(':');
        chars = (hh.padStart(2, ' ') + mm.padEnd(2, ' ')).slice(-4).split('');
        colon = text.includes(':');
      }
      this.digits.forEach((segs, i) => {
        const on = MAP[chars[i]] || '';
        Object.entries(segs).forEach(([k, el]) => el.classList.toggle('on', on.includes(k)));
      });
      this.colon.forEach((c) => c.classList.toggle('on', colon));
      this.svg.classList.toggle('blink', !!blink);
    }
  }

  RR.ui.SevenSegmentView = SevenSegmentView;
})((window.RR = window.RR || {}));
