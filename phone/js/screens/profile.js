// screens/profile.js — "Profil": the body hologram with the six attributes,
// the achievements, the plan, and the way to everything else (settings,
// body weight, measurements, backup, history).

import { h, fill, go } from '../util.js';
import * as L from '../life/core.js';
import { XP, ATTRS, TIPS } from '../life/plan.js';
import { countUp, iconSvg, lrToast } from '../life/fx.js';
import { bodySvg, TAGPOS } from '../life/body.js';
import { openReminders } from '../life/calendar.js';

const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }

let selAttr = null;
let prevAttr = null;
let root = null;

export async function render(container) {
  root = container;
  const link = (hash, label, sub) => h('a', { class: 'list-item', href: hash }, h('div', {}, h('div', { class: 'title' }, label), sub ? h('div', { class: 'sub' }, sub) : null), h('span', { class: 'end' }, '›'));
  const bodyWrap = h('div', { class: 'lr-body-wrap', id: 'lr-bodywrap' });
  bodyWrap.innerHTML = bodySvg();
  bodyWrap.addEventListener('click', (e) => { const g = e.target.closest('[data-attr]'); if (g) { selAttr = g.getAttribute('data-attr'); paintBody(); } });
  fill(container, h('div', { class: 'life' },
    h('h1', {}, 'Profil'),
    h('section', { class: 'card lr-panel' },
      h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h' }, 'Dein Körper'), h('span', { class: 'lr-sp' }), h('span', { class: 'lr-power' }, 'POWER ', h('b', { class: 'mono', id: 'lr-power' }, '6'))),
      bodyWrap,
      h('div', { class: 'lr-tabs', id: 'lr-tabs' }),
      h('div', { class: 'lr-adetail', id: 'lr-adetail' }),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Jeder Task trainiert ein Attribut, jeder harte Satz im Training gibt Kraft. Je höher das Level, desto stärker leuchtet der Körperteil. Tippe auf den Körper oder ein Attribut.')),
    h('section', { class: 'card lr-panel' },
      h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h' }, 'Upgrades'), h('span', { class: 'lr-sp' }), h('span', { class: 'mono muted small', id: 'lr-badgecount' })),
      h('div', { class: 'lr-badges', id: 'lr-badges' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Dein Plan'), h('div', { id: 'lr-plan' })),
    h('h2', {}, 'Mehr'),
    link('#/history', 'Trainings-Verlauf', 'Alle Trainings, die noch auf dem iPhone sind'),
    link('#/bodyweights', 'Körpergewicht'),
    link('#/measurements', 'Körpermaße'),
    link('#/backup', 'Sichern (Export / Import)', 'Alles in eine Datei: Training und Heute'),
    link('#/settings', 'Einstellungen', 'Aussehen, Pausen, Vibration, Töne'),
    h('button', { class: 'list-item', type: 'button', onclick: openReminders }, h('div', {}, h('div', { class: 'title' }, 'Erinnerungen im Kalender'),
      h('div', { class: 'sub' }, 'Gebete, Prüfungen und Gym-Tage als Kalender-Datei')), h('span', { class: 'end' }, '›'))));
  paint();
  const stop = L.onLifeChange(paint);
  return () => { stop(); root = null; };
}

function $(id) { return root && root.querySelector(`#${id}`); }

function paint() { if (!root) return; paintBody(); paintBadges(); paintPlan(); }

function weakest(S) { return ATTRS.slice().sort((a, b) => S[a.id].lvl - S[b.id].lvl || S[a.id].xp - S[b.id].xp)[0].id; }

function paintBody() {
  const S = L.attrStats(); const wrap = $('lr-bodywrap');
  const weak = weakest(S); const sel = selAttr || weak;
  let power = 0;
  for (const a of ATTRS) {
    const s = S[a.id]; power += s.lvl;
    const op = Math.min(0.92, 0.16 + (s.lvl - 1) * 0.07 + s.into / s.need * 0.07);
    const g = wrap.querySelector(`#r-${a.id}`);
    g.setAttribute('fill', a.color); g.setAttribute('fill-opacity', op.toFixed(2));
    g.setAttribute('stroke', a.color); g.setAttribute('stroke-opacity', '.55'); g.setAttribute('stroke-width', '.7');
    g.style.filter = `drop-shadow(0 0 ${(2 + Math.min(9, s.lvl)).toFixed(0)}px ${a.color})`;
    g.style.opacity = a.id === sel ? '1' : '.62';
  }
  const cha = ATTRS.find((a) => a.id === 'cha').color;
  const eyes = wrap.querySelector('#lr-eyes'); eyes.setAttribute('fill', cha); eyes.style.opacity = String(Math.min(1, 0.5 + S.cha.lvl * 0.06));
  const aura = wrap.querySelector('#lr-aura'); aura.setAttribute('stroke', cha); aura.setAttribute('stroke-opacity', String(Math.min(0.85, 0.12 + S.cha.lvl * 0.07)));
  aura.style.filter = `blur(${Math.min(4, 1 + S.cha.lvl * 0.3).toFixed(1)}px)`;
  const soul = ATTRS.find((a) => a.id === 'sel').color;
  wrap.querySelector('#lr-soulcore').setAttribute('r', (4.5 + Math.min(7, (S.sel.lvl - 1) * 0.8)).toFixed(1));
  const rays = wrap.querySelector('#lr-soulrays'); rays.setAttribute('stroke', soul); rays.setAttribute('stroke-opacity', String(Math.min(0.9, 0.15 + S.sel.lvl * 0.08)));
  wrap.querySelector('#lr-heart').style.setProperty('--beat', `${(1.3 - Math.min(0.6, (S.vit.lvl - 1) * 0.06)).toFixed(2)}s`);
  wrap.querySelector('#lr-nerve').style.animationDuration = `${(2.4 - Math.min(1.5, (S.int.lvl - 1) * 0.12)).toFixed(2)}s`;

  const ht = wrap.querySelector('#lr-htags'); ht.replaceChildren();
  for (const a of ATTRS) {
    const s = S[a.id]; const P = TAGPOS[a.id]; const [px, py] = P.pt; const [bx, by] = P.box; const right = bx > 150;
    const ey = by + 11; const ex = right ? bx - 10 : bx + 68; const edge = right ? bx : bx + 58; const on = a.id === sel;
    const g = sv('g', { class: 'htag', 'data-attr': a.id });
    g.append(sv('polyline', { points: `${px},${py} ${ex},${ey} ${edge},${ey}`, fill: 'none', stroke: a.color, 'stroke-width': on ? '1.1' : '.7', 'stroke-opacity': on ? '1' : '.7' }),
      sv('circle', { cx: px, cy: py, r: '4', fill: 'none', stroke: a.color, 'stroke-width': '.8', class: 'lr-ping' }),
      sv('circle', { cx: px, cy: py, r: '2', fill: a.color }),
      sv('path', { d: `M${bx} ${by} h58 v14 l-8 8 h-50 z`, fill: on ? a.color : '#0D1115', 'fill-opacity': on ? '.22' : '.92', stroke: a.color, 'stroke-width': on ? '1.4' : '.8' }));
    const t1 = sv('text', { x: bx + 5, y: by + 10, fill: a.color, class: 'tcode' }); t1.textContent = a.short;
    const t2 = sv('text', { x: bx + 53, y: by + 10, 'text-anchor': 'end', fill: '#C5CDD3' }); t2.textContent = `LV ${s.lvl}`;
    g.append(t1, t2, sv('rect', { x: bx + 5, y: by + 14, width: '40', height: '3', fill: '#222C34' }), sv('rect', { x: bx + 5, y: by + 14, width: (40 * s.into / s.need).toFixed(1), height: '3', fill: a.color }));
    ht.append(g);
  }
  countUp($('lr-power'), power);

  fill($('lr-tabs'), ATTRS.map((a) => h('button', { class: 'lr-atab', style: `--ac:${a.color}`, 'aria-pressed': a.id === sel ? 'true' : 'false', onclick: () => { selAttr = a.id; paintBody(); } }, a.short, h('b', {}, String(S[a.id].lvl)))));
  const a = ATTRS.find((x) => x.id === sel); const s = S[sel]; const det = $('lr-adetail');
  det.style.setProperty('--ac', a.color);
  const src = h('div', { class: 'lr-src' });
  for (const task of L.allTasks()) if (task.attr === sel && !task.until) src.append(h('span', {}, task.text, h('em', {}, `+${XP[task.kind] || 10}`)));
  if (sel === 'int') src.append(h('span', {}, 'Lernzeit, pro 2 Min', h('em', {}, '+1')));
  if (sel === 'str') src.append(h('span', {}, 'Jeder harte Satz im Training', h('em', {}, '+1')));
  fill(det,
    h('div', { class: 'hd' }, h('span', { class: 'code' }, a.short), h('div', { class: 'nm' }, h('b', {}, a.name), h('span', {}, a.part)), h('span', { class: 'lv' }, `LV ${s.lvl}`)),
    sel === weak && ATTRS.some((x) => S[x.id].lvl !== s.lvl || S[x.id].xp !== s.xp) ? h('div', {}, h('span', { class: 'lr-weak' }, 'SCHWACHSTELLE · HIER TRAINIEREN')) : null,
    h('div', { class: 'lr-bar2' }, h('i', { style: `width:${Math.round(s.into / s.need * 100)}%` })),
    h('div', { class: 'mono muted small' }, `${s.into} / ${s.need} XP bis LV ${s.lvl + 1} · gesamt ${s.xp} XP`),
    h('div', { class: 'muted small', style: 'text-transform:uppercase;letter-spacing:.08em' }, 'Trainiert durch'), src,
    h('div', { class: 'small' }, TIPS[sel]));
  if (prevAttr) for (const x of ATTRS) if (S[x.id].lvl > prevAttr[x.id]) { lrToast(`▲ ${x.short} LV ${S[x.id].lvl} · ${x.name} steigt`); break; }
  prevAttr = {}; for (const x of ATTRS) prevAttr[x.id] = S[x.id].lvl;
}

function paintBadges() {
  const list = L.badges();
  $('lr-badgecount').textContent = `${list.filter((x) => x[3]).length}/${list.length}`;
  fill($('lr-badges'), list.map(([ic, name, desc, on, c]) => {
    const svg = iconSvg(ic, on ? c : 'var(--muted)');
    return h('div', { class: `lr-badge${on ? ' on' : ''}`, style: `--bc:${c}` }, svg, h('b', {}, name), h('span', {}, desc));
  }));
}

const WDN = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
function daysText(list) { return [1, 2, 3, 4, 5, 6, 0].filter((d) => list.includes(d)).map((d) => WDN[d]).join(' + ') || '–'; }

function paintPlan() {
  const k = L.todayKey(); const c = L.config(); const pt = L.prayTimes(k);
  const up = L.gymDays('gymO', k); const lo = L.gymDays('gymU', k);
  const rest = [0, 1, 2, 3, 4, 5, 6].filter((d) => !up.includes(d) && !lo.includes(d));
  const own = (L.lifePlan().custom || []).filter((t) => !t.until);
  const rows = [
    ['Aufstehen', `${c.wake} · jeden Tag, auch am Wochenende`],
    ['Handy weg', c.phone],
    ['Schlafen', c.bed],
    ['Gym', `${daysText(up)} Oberkörper · ${daysText(lo)} Beine · hakt sich ab, wenn du ein Training beendest`],
    ['Ruhetage', `${daysText(rest)} · 30 Min spazieren`],
    ['Lernen', 'Du sagst, wann und wie lange · passt für jedes Fach'],
    ['Gebete heute', `Fajr ${L.fmtMin(pt.fajr)} · Dhuhr ${L.fmtMin(pt.dhuhr)} · Asr ${L.fmtMin(pt.asr)} · Maghrib ${L.fmtMin(pt.maghrib)} · Isha ${L.fmtMin(pt.isha)}`],
    own.length ? ['Eigene', own.map((t) => t.text).join(' · ')] : null,
    ['Starker Tag', 'Alle MIN-Tasks + 80 % der übrigen'],
    ['XP', 'MIN 15 · Task 10 · Bonus 20 · Lernen +1 pro 2 Min · starker Tag +50'],
  ].filter(Boolean);
  fill($('lr-plan'), rows.map(([key, v]) => h('div', { class: 'lr-plan-row' }, h('span', {}, key), h('b', {}, v))),
    h('div', { class: 'muted small', style: 'margin-top:6px' }, `Gebetszeiten berechnet für ${c.city.name} (Muslim World League, Asr nach ${c.asrFactor === 2 ? 'Hanafi' : 'Standard'}).`),
    h('a', { class: 'btn secondary block', href: '#/plan', style: 'margin-top:10px' }, 'Plan bearbeiten'));
}
