// screens/data.js — "Daten": streak, success rate, the week, XP over 30 days,
// study time, subjects, the last five weeks and how often each task was done.
// Training: workouts per week (8 weeks) and hard sets per muscle this week.
// (The detailed analysis is in the PC app.)

import { h, fill, go } from '../util.js';
import * as L from '../life/core.js';
import { countUp } from '../life/fx.js';
import * as db from '../db.js';
import { listHistory } from '../archive.js';
import { getExercise, getMuscles, muscleShare } from '../library.js';
import { hardSetValue } from '../format.js';

const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  for (const c of kids) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const css = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

let weekOff = 0;
let root = null;
const weekStart = (k) => L.addDays(k, -((L.parseKey(k).getDay() + 6) % 7));

export async function render(container) {
  root = container;
  const kpi = (id, label, color) => h('div', { class: 'lr-kpi', style: `--cc:${color}` }, h('b', { class: 'mono', id }, '0'), h('span', {}, label));
  fill(container, h('div', { class: 'life' },
    h('h1', {}, 'Daten'),
    h('div', { class: 'lr-grid2' },
      kpi('lr-kbest', 'Beste Serie', 'var(--pink, var(--high))'), kpi('lr-krate', 'Erfolgsquote 30 Tage', 'var(--green, var(--ok))'),
      kpi('lr-khours', 'Lernstunden gesamt', 'var(--cyan, var(--text))'), kpi('lr-kgym', 'Trainings gesamt', 'var(--red, var(--high))')),
    h('section', { class: 'card lr-panel', id: 'lr-weekp' }),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Schlaf · 14 Nächte'), h('div', { id: 'lr-sleep14' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Training · 8 Wochen'), h('div', { id: 'lr-gymweeks' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Harte Sätze pro Muskel · diese Woche'), h('div', { id: 'lr-muscles' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'XP-Verlauf · 30 Tage'), h('div', { id: 'lr-xpchart' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Lernzeit · 14 Tage'), h('div', { id: 'lr-studychart' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Fächer · 14 Tage'), h('div', { id: 'lr-subjchart' })),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Aktivität · 5 Wochen'), h('div', { class: 'lr-heat', id: 'lr-heat' }),
      h('div', { class: 'lr-legend' }, h('span', { style: '--c:var(--green, var(--ok))' }, 'Stark'), h('span', { style: '--c:var(--yellow, var(--warn))' }, 'Minimum'),
        h('span', { style: '--c:rgba(176,69,79,.55)' }, 'Verpasst'), h('span', { style: '--c:var(--panel2, var(--line))' }, 'Offen'))),
    h('section', { class: 'card lr-panel' }, h('h2', { class: 'lr-h' }, 'Trefferquote pro Task · 14 Tage'), h('div', { id: 'lr-rulechart' })),
    h('p', { class: 'muted small center' }, 'Alle Diagramme zu Training, Lernen und Gebeten über Monate: in der PC-App nach dem Export.')));
  paint();
  paintSleep14();
  paintTraining();
  const stop = L.onLifeChange(paint);
  return () => { stop(); root = null; };
}

// ── sleep ────────────────────────────────────────────────────────────────

function paintSleep14() {
  const box = $('lr-sleep14'); if (!box) return;
  const t = L.todayKey();
  const nights = Array.from({ length: 14 }, (_, i) => { const k = L.addDays(t, i - 13); return { k, m: L.sleepMin(L.sleepOf(k)), sl: L.sleepOf(k) }; });
  const got = nights.filter((n) => n.m > 0);
  if (!got.length) { fill(box, h('div', { class: 'muted small' }, 'Noch nichts eingetragen. In „Heute“ stellst du mit zwei Reglern ein, wann du eingeschlafen und aufgewacht bist.')); return; }
  const W = 320; const H = 120; const P = { l: 22, r: 8, t: 12, b: 20 }; const bw = (W - P.l - P.r) / nights.length;
  const top = Math.max(10 * 60, ...got.map((n) => n.m));
  const line = css('--line', '#222C34'); const accent = css('--accent', css('--btn-bg', '#E8A04A')); const info = css('--info', css('--text', '#45B5A8'));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lr-chart', role: 'img', 'aria-label': 'Schlaf der letzten 14 Nächte' });
  for (const hrs of [4, 6, 8, 10]) {
    if (hrs * 60 > top) continue;
    const y = P.t + (H - P.t - P.b) * (1 - hrs * 60 / top);
    svg.append(sv('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: line, 'stroke-width': '.5', ...(hrs === 8 ? { 'stroke-dasharray': '3 3' } : {}) }), sv('text', { x: P.l - 4, y: y + 3, 'text-anchor': 'end' }, `${hrs}h`));
  }
  nights.forEach((n, i) => {
    const x = P.l + i * bw + bw * 0.18; const d = new Date(`${n.k}T12:00:00`);
    if (n.m) { const hh = (H - P.t - P.b) * n.m / top; svg.append(sv('rect', { x, y: H - P.b - hh, width: bw * 0.64, height: hh, fill: n.m >= 7 * 60 ? info : accent, class: 'lr-grow', style: `animation-delay:${i * 30}ms` })); }
    if (i % 2 === 1 || i === nights.length - 1) svg.append(sv('text', { x: x + bw * 0.32, y: H - 6, 'text-anchor': 'middle' }, `${d.getDate()}.`));
  });
  const avg = got.reduce((a, n) => a + n.m, 0) / got.length;
  const bedAvg = got.reduce((a, n) => { const [hh, mm] = n.sl.bed.split(':').map(Number); const v = hh * 60 + mm; return a + (v < 12 * 60 ? v + 1440 : v); }, 0) / got.length;
  const clock = (m) => `${L.pad(Math.floor((Math.round(m) % 1440) / 60))}:${L.pad(Math.round(m) % 60)}`;
  fill(box, svg, h('div', { class: 'muted small' }, `Ø ${L.fmtLen(Math.round(avg))} pro Nacht · eingeschlafen im Schnitt um ${clock(bedAvg)} · ${got.length} von 14 Nächten eingetragen`));
}

// ── training ─────────────────────────────────────────────────────────────

const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

async function paintTraining() {
  const history = (await listHistory()).filter((item) => !item.workout.deletedAt);
  if (!root) return;
  const thisMonday = mondayOf(new Date());
  // 8 weeks, the last one is this week
  const weeks = Array.from({ length: 8 }, (_, i) => { const a = new Date(thisMonday); a.setDate(a.getDate() - (7 - i) * 7); return { from: a, n: 0 }; });
  for (const { workout } of history) {
    const at = new Date(workout.startedAt);
    const i = weeks.findLastIndex((w) => at >= w.from);   // older than 8 weeks: -1
    if (i >= 0) weeks[i].n++;
  }
  paintGymWeeks(weeks);
  paintMuscles(await weekMuscles(thisMonday));
}

function paintGymWeeks(weeks) {
  const W = 320; const H = 120; const P = { l: 22, r: 8, t: 14, b: 20 };
  const mx = Math.max(3, ...weeks.map((w) => w.n)); const bw = (W - P.l - P.r) / weeks.length;
  const line = css('--line', '#222C34'); const accent = css('--accent', css('--btn-bg', '#E8A04A')); const info = css('--info', css('--text', '#45B5A8'));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lr-chart', role: 'img', 'aria-label': 'Trainings pro Woche, letzte 8 Wochen' });
  for (let j = 0; j <= mx; j++) { if (mx > 5 && j % 2) continue; const y = P.t + (H - P.t - P.b) * (1 - j / mx); svg.append(sv('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: line, 'stroke-width': '.5' }), sv('text', { x: P.l - 4, y: y + 3, 'text-anchor': 'end' }, String(j))); }
  weeks.forEach((w, i) => {
    const hh = (H - P.t - P.b) * w.n / mx; const x = P.l + i * bw + bw * 0.2; const now = i === weeks.length - 1;
    if (w.n) svg.append(sv('rect', { x, y: H - P.b - hh, width: bw * 0.6, height: hh, fill: now ? accent : info, 'fill-opacity': now ? '1' : '.75', class: 'lr-grow', style: `animation-delay:${i * 50}ms` }),
      sv('text', { x: x + bw * 0.3, y: H - P.b - hh - 4, 'text-anchor': 'middle' }, String(w.n)));
    svg.append(sv('text', { x: x + bw * 0.3, y: H - 6, 'text-anchor': 'middle' }, now ? 'jetzt' : `${w.from.getDate()}.${w.from.getMonth() + 1}.`));
  });
  const done = weeks.slice(0, -1); const avg = done.reduce((a, w) => a + w.n, 0) / done.length;
  fill($('lr-gymweeks'), svg, h('div', { class: 'muted small' }, `Ø ${avg.toLocaleString('de-AT', { maximumFractionDigits: 1 })} Trainings pro Woche (die 7 Wochen davor). Die Woche beginnt am Montag.`));
}

/** Hard sets per muscle since Monday: 1 for a primary muscle, the share for a secondary one. */
async function weekMuscles(monday) {
  const from = monday.getTime();
  const sessions = new Map();
  for (const workout of await db.getAll('workouts')) {
    if (workout.deletedAt || Date.parse(workout.startedAt) < from) continue;
    for (const entry of workout.exercises) {
      const key = `${workout.id}|${entry.exerciseId}`;
      sessions.set(key, { exerciseId: entry.exerciseId, sets: (sessions.get(key)?.sets || []).concat(entry.sets) });
    }
  }
  // exported workouts of this week: the last session of each exercise is still on the phone
  for (const stats of await db.getAll('exerciseStats')) {
    const last = stats.lastSession;
    if (!last || Date.parse(last.startedAt) < from) continue;
    const key = `${last.workoutId}|${stats.exerciseId}`;
    if (!sessions.has(key)) sessions.set(key, { exerciseId: stats.exerciseId, sets: last.sets });
  }
  const out = new Map(getMuscles().map((m) => [m.id, { name: m.name, sets: 0 }]));
  for (const session of sessions.values()) {
    const exercise = getExercise(session.exerciseId);
    if (!exercise) continue;
    const hard = session.sets.reduce((sum, set) => sum + hardSetValue(set, exercise), 0);
    if (!hard) continue;
    for (const [id, m] of out) { const share = muscleShare(exercise, id); if (share) m.sets += hard * share; }
  }
  return [...out.values()];
}

function paintMuscles(list) {
  const box = $('lr-muscles'); if (!box) return;
  const hit = list.filter((m) => m.sets > 0).sort((a, b) => b.sets - a.sets);
  const zero = list.filter((m) => m.sets <= 0);
  if (!hit.length) { fill(box, h('div', { class: 'muted small' }, 'Diese Woche noch kein Training. Nach dem ersten Training siehst du hier, wie viele harte Sätze jeder Muskel bekommen hat.')); return; }
  const SW = 320; const rowH = 22; const max = Math.max(12, ...hit.map((m) => m.sets));
  const text = css('--text', '#C5CDD3'); const panel = css('--panel2', css('--line', '#131A20')); const accent = css('--accent', css('--btn-bg', '#E8A04A')); const info = css('--info', css('--text', '#45B5A8'));
  const svg = sv('svg', { viewBox: `0 0 ${SW} ${hit.length * rowH + 14}`, class: 'lr-chart', role: 'img', 'aria-label': 'Harte Sätze pro Muskel diese Woche' });
  const bar = SW - 44; const ref = bar * 10 / max;
  hit.forEach((m, i) => {
    const y = i * rowH; const v = Math.round(m.sets * 10) / 10;
    svg.append(sv('text', { x: 0, y: y + 10, style: `fill:${text};font-size:9.5px` }, m.name),
      sv('rect', { x: 0, y: y + 13, width: bar, height: 5, fill: panel }),
      sv('rect', { x: 0, y: y + 13, width: bar * m.sets / max, height: 5, fill: m.sets >= 10 ? info : accent, class: 'lr-growx', style: `animation-delay:${i * 40}ms` }),
      sv('text', { x: SW, y: y + 19, 'text-anchor': 'end', style: `fill:${m.sets >= 10 ? info : accent}` }, v.toLocaleString('de-AT')));
  });
  svg.append(sv('line', { x1: ref, x2: ref, y1: 0, y2: hit.length * rowH + 2, stroke: text, 'stroke-opacity': '.35', 'stroke-dasharray': '2 3' }),
    sv('text', { x: ref, y: hit.length * rowH + 12, 'text-anchor': 'middle' }, '10'));
  fill(box, svg,
    h('div', { class: 'muted small' }, 'Ein Satz zählt 1 für den Hauptmuskel und anteilig für Hilfsmuskeln. Die Linie bei 10 ist nur ein Richtwert.'),
    zero.length ? h('div', { class: 'muted small' }, `Noch nichts: ${zero.map((m) => m.name).join(', ')}`) : null);
}

function $(id) { return root && root.querySelector(`#${id}`); }

function paint() {
  if (!root) return;
  const t = L.todayKey(); const A = L.allTimeStats();
  countUp($('lr-kbest'), Math.max(L.lifeMeta().best || 0, L.streak().s));
  let ok = 0; let cnt = 0;
  for (let i = 0; i < 30; i++) {
    const k = L.addDays(t, -i);
    if (k < L.lifeMeta().startDate) break;
    const s = L.status(k);
    if (k === t && s === 'open') continue;
    cnt++; if (s === 'full' || s === 'min') ok++;
  }
  countUp($('lr-krate'), cnt ? Math.round(ok / cnt * 100) : 0, '%');
  $('lr-khours').textContent = (Math.round(A.smin / 6) / 10).toLocaleString('de-AT');
  countUp($('lr-kgym'), A.gym);
  paintWeek(t); paintXp(t); paintStudy(t); paintSubjects(t); paintHeat(t); paintRules(t);
}

function paintWeek(t) {
  const ws = L.addDays(weekStart(t), weekOff * 7); const we = L.addDays(ws, 6); const a = L.parseKey(ws); const b = L.parseKey(we);
  const days = L.allDays();
  fill($('lr-weekp'),
    h('div', { class: 'lr-daynav' },
      h('button', { 'aria-label': 'Vorherige Woche', onclick: () => { weekOff--; paint(); } }, '‹'),
      h('div', { class: 'd' }, weekOff === 0 ? 'Diese Woche' : `${a.getDate()}. ${L.MON[a.getMonth()]} – ${b.getDate()}. ${L.MON[b.getMonth()]}`),
      h('button', { 'aria-label': 'Nächste Woche', disabled: weekOff >= 0, onclick: () => { weekOff = Math.min(0, weekOff + 1); paint(); } }, '›')),
    h('div', { class: 'lr-week' }, [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const k = L.addDays(ws, i); const s = L.status(k); const d = L.parseKey(k);
      const gym = days[k] && (days[k].done || []).some((id) => id === 'gymO' || id === 'gymU');
      return h('button', { class: `lr-wd ${s}${k === t ? ' today' : ''}`, disabled: k > t, 'aria-label': L.fmtDay(k), onclick: () => go('#/today') },
        h('span', { class: 'n' }, L.WD[d.getDay()]), h('span', { class: 'dt' }, String(d.getDate())), h('span', { class: 'dot' }),
        h('span', { class: 'b' }, L.shortLen(L.studyMin(k))), h('span', { class: 'g' }, gym ? 'GYM' : ''));
    })),
    h('div', { class: 'muted small' }, 'Punkt: wie der Tag lief. Darunter: Lernzeit und ob trainiert wurde.'));
}

function paintXp(t) {
  const W = 320; const H = 130; const P = { l: 30, r: 8, t: 10, b: 20 };
  const days = []; for (let i = 29; i >= 0; i--) days.push(L.addDays(t, -i));
  let base = 0; for (const k in L.allDays()) if (k < days[0]) base += L.dayXp(k);
  const cum = []; let acc = base; for (const k of days) { acc += L.dayXp(k); cum.push(acc); }
  const mx = Math.max(100, ...cum); const mn = Math.min(base, ...cum);
  const X = (i) => P.l + i * (W - P.l - P.r) / 29; const Y = (v) => P.t + (H - P.t - P.b) * (1 - (v - mn) / ((mx - mn) || 1));
  const cyan = css('--cyan', css('--text', '#4FB3BF')); const gold = css('--yellow', css('--gold', '#C9A24A')); const line = css('--line', '#222C34');
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lr-chart', role: 'img', 'aria-label': 'XP-Verlauf der letzten 30 Tage' });
  for (let j = 0; j <= 3; j++) { const v = mn + (mx - mn) * j / 3; const y = Y(v); svg.append(sv('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: line, 'stroke-width': '.5' }), sv('text', { x: P.l - 4, y: y + 3, 'text-anchor': 'end' }, String(Math.round(v)))); }
  [0, 14, 29].forEach((i) => { const d = L.parseKey(days[i]); svg.append(sv('text', { x: X(i), y: H - 5, 'text-anchor': i === 0 ? 'start' : i === 29 ? 'end' : 'middle' }, `${d.getDate()}. ${L.MON[d.getMonth()]}`)); });
  const pts = cum.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
  svg.append(sv('path', { d: `M${X(0)},${H - P.b} L${pts.join(' L')} L${X(29)},${H - P.b}Z`, fill: cyan, 'fill-opacity': '.12' }));
  const pl = sv('polyline', { points: pts.join(' '), fill: 'none', stroke: cyan, 'stroke-width': '2', 'stroke-linejoin': 'round', class: 'lr-draw' });
  svg.append(pl, sv('circle', { cx: X(29), cy: Y(cum[29]), r: '4', fill: gold }), sv('text', { x: X(29) - 6, y: Y(cum[29]) - 8, 'text-anchor': 'end', style: `fill:${gold};font-size:10px` }, `${cum[29]} XP`));
  fill($('lr-xpchart'), svg);
  requestAnimationFrame(() => { try { pl.style.setProperty('--len', pl.getTotalLength() + 1); } catch { pl.style.setProperty('--len', 2000); } });
}

function paintStudy(t) {
  const W = 320; const H2 = 120; const P = { l: 30, r: 8, t: 10, b: 20 };
  const d14 = []; for (let i = 13; i >= 0; i--) d14.push(L.addDays(t, -i));
  const vals = d14.map((k) => L.studyMin(k) / 60); const bm = Math.max(3, Math.ceil(Math.max(...vals)));
  const line = css('--line', '#222C34'); const pink = css('--pink', css('--high', '#B04C7C')); const violet = css('--violet', css('--muted', '#6C6299')); const gold = css('--yellow', css('--gold', '#C9A24A'));
  const s2 = sv('svg', { viewBox: `0 0 ${W} ${H2}`, class: 'lr-chart', role: 'img', 'aria-label': 'Lernzeit der letzten 14 Tage in Stunden' });
  const bw = (W - P.l - P.r) / 14;
  for (let j = 0; j <= bm; j++) { if (bm > 6 && j % 2) continue; const y = P.t + (H2 - P.t - P.b) * (1 - j / bm); s2.append(sv('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: line, 'stroke-width': '.5' }), sv('text', { x: P.l - 4, y: y + 3, 'text-anchor': 'end' }, `${j}h`)); }
  const goalY = P.t + (H2 - P.t - P.b) * (1 - 2 / bm);
  s2.append(sv('line', { x1: P.l, x2: W - P.r, y1: goalY, y2: goalY, stroke: pink, 'stroke-width': '1', 'stroke-dasharray': '4 3' }), sv('text', { x: P.l + 4, y: goalY - 3, style: `fill:${pink}` }, 'Ziel 2 Std'));
  vals.forEach((v, i) => {
    const hh = (H2 - P.t - P.b) * v / bm; const x = P.l + i * bw + bw * 0.18; const isT = i === 13;
    if (v > 0) s2.append(sv('rect', { x, y: H2 - P.b - hh, width: bw * 0.64, height: hh, fill: isT ? gold : (v >= 2 ? violet : line), class: 'lr-grow', style: `animation-delay:${i * 40}ms` }));
    const d = L.parseKey(d14[i]);
    if (i % 2 === 1 || isT) s2.append(sv('text', { x: x + bw * 0.32, y: H2 - 6, 'text-anchor': 'middle' }, isT ? 'heute' : L.WD[d.getDay()]));
  });
  fill($('lr-studychart'), s2);
}

function paintSubjects(t) {
  const d14 = []; for (let i = 13; i >= 0; i--) d14.push(L.addDays(t, -i));
  const agg = new Map();
  for (const k of d14) for (const x of L.peek(k).study || []) if (x.ok) { const nm = (x.sub || '').trim() || 'Ohne Fach'; const key = nm.toLowerCase(); const o = agg.get(key) || { nm, m: 0 }; o.m += x.min || 0; agg.set(key, o); }
  const arr = [...agg.values()].sort((a, b) => b.m - a.m);
  const box = $('lr-subjchart');
  if (!arr.length) { fill(box, h('div', { class: 'muted small' }, 'Noch keine Lernzeit eingetragen. Wenn du beim Eintragen ein Fach wählst, siehst du hier, wie viel Zeit jedes Fach bekommt.')); return; }
  const SW = 320; const mxm = arr[0].m || 1; const cyan = css('--cyan', css('--text', '#4FB3BF')); const panel = css('--panel2', css('--line', '#131A20')); const text = css('--text', '#C5CDD3');
  const s4 = sv('svg', { viewBox: `0 0 ${SW} ${arr.length * 24 + 4}`, class: 'lr-chart', role: 'img', 'aria-label': 'Lernzeit pro Fach' });
  arr.forEach((o, i) => {
    const y = i * 24;
    s4.append(sv('text', { x: 0, y: y + 10, style: `fill:${text};font-size:9.5px` }, o.nm.length > 26 ? `${o.nm.slice(0, 25)}…` : o.nm),
      sv('rect', { x: 0, y: y + 14, width: SW - 50, height: 5, fill: panel }),
      sv('rect', { x: 0, y: y + 14, width: (SW - 50) * o.m / mxm, height: 5, fill: cyan, class: 'lr-growx', style: `animation-delay:${i * 60}ms` }),
      sv('text', { x: SW, y: y + 20, 'text-anchor': 'end', style: `fill:${cyan}` }, L.shortLen(o.m)));
  });
  fill(box, s4);
}

function paintHeat(t) {
  const hs = L.addDays(weekStart(t), -28);
  fill($('lr-heat'), ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((n) => h('div', { class: 'h' }, n)),
    Array.from({ length: 35 }, (_, i) => { const k = L.addDays(hs, i); const s = k > t ? 'open' : L.status(k); return h('div', { class: `c ${s}${k === t ? ' today' : ''}`, title: L.fmtDay(k), style: `animation-delay:${i * 18}ms` }); }));
}

function paintRules(t) {
  const RW = 320; const rowH = 24; const span = [];
  for (let i = 13; i >= 0; i--) { const k = L.addDays(t, -i); if (k >= L.lifeMeta().startDate) span.push(k); }
  const shown = L.allTasks().filter((task) => span.some((k) => L.activeTasks(k).some((t) => t.id === task.id)));
  const s3 = sv('svg', { viewBox: `0 0 ${RW} ${shown.length * rowH + 4}`, class: 'lr-chart', role: 'img', 'aria-label': 'Trefferquote pro Task' });
  const text = css('--text', '#C5CDD3'); const panel = css('--panel2', css('--line', '#131A20'));
  shown.forEach((task, i) => {
    const act = span.filter((k) => L.activeTasks(k).some((t) => t.id === task.id)); const hit = act.filter((k) => L.peek(k).done.includes(task.id)).length;
    const p = act.length ? hit / act.length : 0; const y = i * rowH;
    const c = task.attr === 'sel' ? css('--soul', css('--gold', '#E2D9C4')) : task.kind === 'min' ? css('--yellow', css('--warn', '#C9A24A')) : task.kind === 'bonus' ? css('--violet', css('--muted', '#6C6299')) : css('--green', css('--ok', '#5E9E80'));
    s3.append(sv('text', { x: 0, y: y + 10, style: `fill:${text};font-size:9.5px` }, task.text),
      sv('rect', { x: 0, y: y + 14, width: RW - 40, height: 5, fill: panel }));
    if (p > 0) s3.append(sv('rect', { x: 0, y: y + 14, width: (RW - 40) * p, height: 5, fill: c, class: 'lr-growx', style: `animation-delay:${i * 40}ms` }));
    s3.append(sv('text', { x: RW, y: y + 20, 'text-anchor': 'end', style: `fill:${c}` }, `${Math.round(p * 100)}%`));
  });
  fill($('lr-rulechart'), s3);
}
