// life/fx.js — the effects of the cyberpunk look: smog, light beams, rain, film
// grain, the old-TV screen, the scan between screens, the boot text, sparks,
// achievements, level-up.
// Everything is skipped when the phone asks for less motion.

import { h, reducedMotion } from '../util.js';
import { settings } from '../settings.js';

export const HEX = '<svg viewBox="0 0 24 24"><polygon points="12,1.5 21.5,7 21.5,17 12,22.5 2.5,17 2.5,7"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>';

const cyber = () => document.documentElement.dataset.theme === 'cyber';

/* ---------- Sounds (only if switched on in Settings) ---------- */

let actx = null;
export function beep(f = 880, n = 1) {
  if (!settings().sounds) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = 'square'; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      const t0 = actx.currentTime + i * 0.3;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.start(t0); o.stop(t0 + 0.25);
    }
  } catch { /* no audio */ }
}
/** Unlock audio during a tap (iOS plays nothing that did not start from a tap). */
export function unlockAudio() {
  if (!settings().sounds) return;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch { /* */ }
}

/* ---------- Small effects ---------- */

/** "+15 XP" and sparks at a point on the screen. */
export function burst(x, y, xp) {
  if (reducedMotion()) return;
  if (xp) { const p = h('div', { class: 'lr-pop', style: `left:${x}px;top:${y - 10}px` }, `+${xp} XP`); document.body.append(p); setTimeout(() => p.remove(), 1000); }
  const cols = ['var(--green, #5E9E80)', 'var(--cyan, #4FB3BF)', 'var(--pink, #B04C7C)', 'var(--yellow, #C9A24A)'];
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2; const d = 30 + Math.random() * 50;
    const s = h('div', { class: 'lr-spark', style: `left:${x}px;top:${y}px;--c:${cols[i % 4]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px` });
    document.body.append(s); setTimeout(() => s.remove(), 700);
  }
}
export function burstAt(node, xp) {
  if (!node) { burst(innerWidth / 2, innerHeight / 2, xp); return; }
  const b = node.getBoundingClientRect();
  burst(b.left + b.width / 2, b.top + b.height / 2, xp);
}

/** Count a number up to its new value. */
export function countUp(node, to, suffix = '') {
  const from = parseFloat(node.dataset.v || '0');
  node.dataset.v = to;
  if (reducedMotion() || from === to) { node.textContent = to + suffix; return; }
  const t0 = performance.now(); const dur = 700;
  (function f(t) {
    const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3);
    node.textContent = Math.round(from + (to - from) * e) + suffix;
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}

/** A message at the top in a colour (green for good news). */
export function lrToast(message, color) {
  document.querySelectorAll('.toast').forEach((el) => el.remove());
  const el = h('div', { class: 'toast', role: 'status', style: color ? `--tc:${color}` : '' }, message);
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}

/* ---------- Ambient: smog, light beams, rain, film grain, old TV ---------- */

let ambientOn = false;
/** Put the background layers in place (or take them away) to match the theme and settings. */
export function syncAmbient() {
  const want = cyber();
  document.querySelectorAll('.lr-smog, .lr-beams, .lr-rain, .lr-scan, .lr-grain, .lr-crt, .lr-fog').forEach((el) => {
    if (!want || (el.classList.contains('lr-crt') && !settings().crt)) el.remove();
  });
  if (!want) { ambientOn = false; return; }
  if (!ambientOn || !document.querySelector('.lr-smog')) {
    makeTiles();
    document.body.prepend(
      h('div', { class: 'lr-smog', 'aria-hidden': 'true' }),
      h('div', { class: 'lr-beams', 'aria-hidden': 'true' }, h('i', {}), h('i', {})),
      h('div', { class: 'lr-rain', 'aria-hidden': 'true' }, h('i', { class: 'r2' }), h('i', { class: 'r1' })));
    document.body.append(h('div', { class: 'lr-scan', 'aria-hidden': 'true' }), h('div', { class: 'lr-grain', 'aria-hidden': 'true' }));
    ambientOn = true;
  }
  if (settings().crt && !document.querySelector('.lr-crt')) document.body.append(h('div', { class: 'lr-crt', 'aria-hidden': 'true' }, h('div', { class: 'flick' })));
}

let tilesMade = false;
function makeTiles() {
  if (tilesMade) return;
  tilesMade = true;
  try {
    const mk = (n, len, alpha) => {
      const c = document.createElement('canvas'); c.width = 180; c.height = 180;
      const x = c.getContext('2d'); x.strokeStyle = `rgba(190,200,210,${alpha})`; x.lineWidth = 1;
      for (let i = 0; i < n; i++) { const px = Math.random() * 180; const py = Math.random() * 180; const l = len * (0.6 + Math.random() * 0.8); x.beginPath(); x.moveTo(px, py); x.lineTo(px - l * 0.15, py + l); x.stroke(); }
      return `url(${c.toDataURL()})`;
    };
    document.documentElement.style.setProperty('--rain1', mk(22, 18, 0.5));
    document.documentElement.style.setProperty('--rain2', mk(34, 10, 0.35));
    const g = document.createElement('canvas'); g.width = g.height = 110;
    const gx = g.getContext('2d'); const im = gx.createImageData(110, 110);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    gx.putImageData(im, 0, 0);
    document.documentElement.style.setProperty('--grain', `url(${g.toDataURL()})`);
  } catch { /* no canvas */ }
}

/* ---------- Between the main screens: the new screen is scanned in ---------- */

/** Swap the screen with mid(), then scan it in from the top (calm, like an old monitor). */
export function staticFx(mid) {
  let testing = false;
  try { testing = localStorage.getItem('lr.boot') === 'off'; } catch { /* */ }      // the tests stop the clock
  mid();
  if (reducedMotion() || !cyber() || testing) return;
  const screen = document.getElementById('screen');
  screen.classList.remove('lr-scanin'); void screen.offsetWidth; screen.classList.add('lr-scanin');
  document.querySelectorAll('.lr-scanline').forEach((el) => el.remove());
  const line = h('div', { class: 'lr-scanline', 'aria-hidden': 'true' });
  document.body.append(line);
  setTimeout(() => { line.remove(); screen.classList.remove('lr-scanin'); }, 480);
}

/* ---------- Boot text, once a day ---------- */

export function boot(rank) {
  if (reducedMotion() || !cyber()) return Promise.resolve(false);
  try {
    const d = new Date().toDateString();
    if (localStorage.getItem('lr.bootday') === d || localStorage.getItem('lr.boot') === 'off') return Promise.resolve(false);   // 'off': the tests
    localStorage.setItem('lr.bootday', d);
  } catch { return Promise.resolve(false); }
  const log = h('pre', { class: 'lr-bootlog' });
  const bar = h('i', {});
  const box = h('div', { class: 'lr-boot', role: 'status' },
    h('div', { class: 'lr-bootbox' },
      h('div', { class: 'lr-brand' }, 'LIFE', h('span', {}, '//'), 'RESET'),
      log, h('div', { class: 'lr-bootbar' }, bar), h('div', { class: 'skip' }, 'TIPPEN ZUM ÜBERSPRINGEN')));
  document.body.append(box);
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Noch wach' : hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend';
  const lines = ['SYSTEM 4.0 ············ BEREIT', 'STADT ·················· WIEN', 'WETTER ················ SMOG, REGEN',
    'TRAININGSDATEN ········· OK', 'PLAN FÜR HEUTE ········· GELADEN', `${greet}, ${rank}.`];
  let i = 0; let done = false; let gone;
  const finished = new Promise((resolve) => { gone = resolve; });
  requestAnimationFrame(() => { bar.style.width = '100%'; });
  const iv = setInterval(() => { if (i < lines.length) log.textContent += `${lines[i++]}\n`; else finish(); }, 230);
  function finish() {
    if (done) return; done = true; clearInterval(iv);
    box.style.transition = 'opacity .45s, filter .45s'; box.style.opacity = '0'; box.style.filter = 'brightness(2)';
    setTimeout(() => { box.remove(); gone(true); }, 460);
  }
  box.addEventListener('click', finish, { once: true });
  setTimeout(finish, 4600);
  return finished;          // resolves when the boot text is gone
}

/* ---------- Achievements and level-up ---------- */

export const ICON = {
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z"/>',
  book: '<path d="M4 4h7a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-5a3 3 0 00-3 3v13a2 2 0 012-2h6z"/>', crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  star: '<path d="M12 2l3 6 6 1-4.5 4 1 6.5L12 16l-5.5 3.5 1-6.5L3 9l6-1z"/>', chip: '<rect x="6" y="6" width="12" height="12"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  moon: '<path d="M19 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 9.5 10.5z"/>', iron: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
};
export function iconSvg(name, color) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', color);
  s.setAttribute('stroke-width', '1.6'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('stroke-linecap', 'round');
  s.innerHTML = ICON[name];
  return s;
}

export function showAchievement([ic, name, desc, , color]) {
  const o = h('div', { class: 'lr-ach', style: `--bc:${color}`, role: 'status' },
    iconSvg(ic, color), h('div', {}, h('small', {}, 'ERFOLG FREIGESCHALTET'), h('b', {}, name), h('span', {}, desc)));
  o.addEventListener('click', () => o.remove());
  document.body.append(o);
  beep(1175, 2);
  setTimeout(() => o.classList.add('out'), 3200);
  setTimeout(() => o.remove(), 3700);
}

export function showLevelUp(lvl, rank) {
  const o = h('div', { class: 'lr-lvlup', role: 'dialog', 'aria-label': 'Level aufgestiegen' },
    h('div', { class: 'box' }, h('div', { class: 'sub' }, 'LEVEL UP'), h('div', { class: 'big mono' }, `LVL ${lvl}`),
      h('div', { class: 'lr-rank' }, rank.toUpperCase()),
      h('p', { class: 'muted', style: 'max-width:28ch' }, 'Disziplin zahlt sich aus. Weiter so.'),
      h('button', { class: 'btn', onclick: () => o.remove() }, 'Weiter')));
  document.body.append(o);
  burst(innerWidth / 2, innerHeight / 2, 0);
  beep(1320);
}
