// screens/today.js — "Heute": level and streak, what is due now, the five
// prayers, the list of the day and the exams (the main screen of Life Reset).

import { h, fill, go, openSheet, confirmSheet } from '../util.js';
import * as L from '../life/core.js';
import { XP, XP_FULL, SECTIONS, ATTRS, PRAYERS, DIRECTIVES } from '../life/plan.js';
import { HEX, burstAt, countUp, lrToast, beep, unlockAudio } from '../life/fx.js';
import { dayMessage } from '../life/events.js';
import { sceneSvg } from '../life/scene.js';
import { openQibla } from './plan.js';

let viewDay = null;
let nowSkip = new Set(); let nowSkipDay = ''; let nowPin = null;
let nowBusy = false; let nowSig = ''; let nowTimer = null; let nowReady = 0;
let justOn = null; let justStudy = null;
let prevXp = null;
let root = null;

const attrOf = (task) => ATTRS.find((a) => a.id === task.attr);
const hexEl = (cls = 'lr-hex') => { const e = h('span', { class: cls, 'aria-hidden': 'true' }); e.innerHTML = HEX; return e; };

export async function render(container) {
  root = container;
  if (!viewDay || viewDay > L.todayKey()) viewDay = L.todayKey();
  const cyber = document.documentElement.dataset.theme === 'cyber';
  const gear = h('button', { class: 'lr-gear', 'aria-label': 'Einstellungen', onclick: () => go('#/settings') });
  gear.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4z"/></svg>';
  const scene = h('div', { class: 'lr-scene', 'aria-hidden': 'true' });
  if (cyber) scene.innerHTML = `${sceneSvg()}<div class="cap" id="lr-cap"></div>`;
  fill(container, h('div', { class: 'life' },
    h('header', { class: 'lr-head' },
      h('div', {}, h('div', { class: 'lr-date', id: 'lr-date' }), h('div', { class: 'lr-brand lr-glitch' }, 'LIFE', h('span', {}, '//'), 'RESET')),
      gear),
    cyber ? scene : null,
    h('section', { class: 'card lr-panel', id: 'lr-hud' }),
    h('div', { id: 'lr-msgs' }),
    h('section', { class: 'card lr-panel lr-ramadan', id: 'lr-ramadan' }),
    h('section', { class: 'card lr-panel lr-now', id: 'lr-now' }),
    h('section', { class: 'card lr-panel lr-sleep', id: 'lr-sleep' }),
    h('section', { class: 'card lr-panel lr-debrief', id: 'lr-debrief' }),
    h('section', { class: 'card lr-panel', id: 'lr-prayers' }),
    h('section', { class: 'card lr-panel', id: 'lr-day' }),
    h('section', { class: 'card lr-panel', id: 'lr-exams' })));
  paint();
  const stop = L.onLifeChange(() => { if (!nowBusy) paint(); });
  const tick = setInterval(() => {
    const t = L.todayKey();
    if (viewDay > t) viewDay = t;
    if (!nowBusy) { tickNow(); paintPrayers(); }
  }, 20000);
  return () => { stop(); clearInterval(tick); clearTimeout(nowTimer); nowBusy = false; root = null; };
}

function $(id) { return root && root.querySelector(`#${id}`); }

function paint() {
  if (!root) return;
  paintHud(); paintMsgs(); paintRamadan(); paintNow(); paintSleep(); paintDebrief(); paintPrayers(); paintDay(); paintExams();
  justOn = null; justStudy = null;
}

/* ---------- Sleep: two sliders, saved when you let go ---------- */

const hhmm = (m) => `${L.pad(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${L.pad(((m % 60) + 60) % 60)}`;
// the bedtime slider runs from 19:00 to 05:00 (minutes after midnight, past midnight + 1440)
const bedVal = (t) => { const [a, b] = t.split(':').map(Number); const v = a * 60 + b; return v < 12 * 60 ? v + 1440 : v; };
const wakeVal = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };

function paintSleep() {
  const box = $('lr-sleep'); if (!box) return;
  const k = viewDay; const saved = L.sleepOf(k); const c = L.config();
  const sl = saved || { bed: c.bed, wake: c.wake };
  const night = `${L.fmtDay(L.addDays(k, -1)).split(',')[0]} auf ${L.fmtDay(k).split(',')[0]}`;
  const out = h('div', { class: 'lr-sleep-sum mono' });
  const bed = h('input', { type: 'range', min: 19 * 60, max: 29 * 60, step: 5, value: bedVal(sl.bed), 'aria-label': 'Eingeschlafen um' });
  const wake = h('input', { type: 'range', min: 3 * 60, max: 13 * 60, step: 5, value: wakeVal(sl.wake), 'aria-label': 'Aufgewacht um' });
  const bedOut = h('span', { class: 'mono lr-sleep-t' }); const wakeOut = h('span', { class: 'mono lr-sleep-t' });
  const show = () => {
    const now = { bed: hhmm(Number(bed.value)), wake: hhmm(Number(wake.value)) };
    bedOut.textContent = now.bed; wakeOut.textContent = now.wake;
    out.textContent = `${saved ? 'Geschlafen' : 'Wären'}: ${L.fmtLen(L.sleepMin(now))}${saved ? '' : ' · noch nicht eingetragen'}`;
    return now;
  };
  const save = async () => { const now = show(); await L.setSleep(k, now.bed, now.wake); lrToast(`Schlaf eingetragen: ${L.fmtLen(L.sleepMin(now))}`); };
  bed.addEventListener('input', show); wake.addEventListener('input', show);
  bed.addEventListener('change', save); wake.addEventListener('change', save);
  fill(box,
    h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h' }, 'Schlaf'), h('span', { class: 'lr-sp' }), h('span', { class: 'mono muted small' }, night)),
    h('label', { class: 'lr-sleep-row' }, h('span', {}, 'Eingeschlafen'), bedOut), bed,
    h('label', { class: 'lr-sleep-row' }, h('span', {}, 'Aufgewacht'), wakeOut), wake,
    out,
    saved ? null : h('button', { class: 'btn secondary block', type: 'button', onclick: save }, 'So eintragen'));
  show();
}

/* ---------- Level, XP, streak ---------- */

function paintHud() {
  const t = L.todayKey(); const xp = L.totalXp(); const lv = L.levelInfo(xp); const { s } = L.streak();
  const hijri = L.hijriText(t);
  $('lr-date').textContent = `SYS://${L.fmtDay(t).toUpperCase()}${hijri ? ` · ${hijri.toUpperCase()}` : ''}`;
  const cap = $('lr-cap');
  if (cap) cap.textContent = `${L.config().city.name.toUpperCase()} · ${new Date().toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })} · ${L.rankOf(lv.lvl).toUpperCase()} · LVL ${lv.lvl}`;
  const box = $('lr-hud');
  if (!box.firstChild) {
    box.innerHTML = `<div class="lr-hud"><div class="lr-lvl"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="37" fill="none" stroke="var(--line)" stroke-width="4"/>
      <circle class="arc" cx="42" cy="42" r="37" fill="none" stroke="var(--yellow, var(--gold))" stroke-width="4" stroke-dasharray="232.5" stroke-dashoffset="232.5" style="transition:stroke-dashoffset .9s"/></svg>
      <div class="n mono" id="lr-lvl">1</div><div class="l">LEVEL</div></div>
      <div style="display:flex;flex-direction:column;gap:6px;min-width:0"><div class="lr-rank" id="lr-rank"></div><div class="lr-xpbar"><i id="lr-xpfill" style="width:0"></i></div>
      <div class="mono muted small" id="lr-xptext"></div></div></div>
      <div class="lr-chips"><div class="lr-chip" style="--cc:var(--pink, var(--high))"><b class="mono" id="lr-streak">0</b><span>Tage Serie</span></div>
      <div class="lr-chip" style="--cc:var(--green, var(--ok))"><b class="mono" id="lr-xptoday">0</b><span>XP heute</span></div>
      <div class="lr-chip" style="--cc:var(--cyan, var(--text))"><b class="mono" id="lr-studytoday">0</b><span>Min gelernt</span></div></div>
      <div class="lr-directive" id="lr-directive"></div>`;
  }
  countUp($('lr-lvl'), lv.lvl);
  $('lr-rank').textContent = L.rankOf(lv.lvl).toUpperCase();
  $('lr-xpfill').style.width = `${Math.round(lv.into / lv.need * 100)}%`;
  const bar = $('lr-xpfill').parentNode;
  if (prevXp !== null && xp > prevXp) { bar.classList.remove('flash'); void bar.offsetWidth; bar.classList.add('flash'); }
  prevXp = xp;
  box.querySelector('.arc').setAttribute('stroke-dashoffset', String(232.5 * (1 - lv.into / lv.need)));
  $('lr-xptext').textContent = `${lv.into} / ${lv.need} XP bis Level ${lv.lvl + 1}`;
  countUp($('lr-streak'), s); countUp($('lr-xptoday'), L.dayXp(t)); countUp($('lr-studytoday'), L.studyMin(t));
  fill($('lr-directive'), h('b', {}, 'DIREKTIVE // '), DIRECTIVES[Math.abs(L.diffDays(t, '2026-01-01')) % DIRECTIVES.length]);
}

function paintMsgs() {
  const t = L.todayKey(); const { atRisk } = L.streak(); const st = L.status(t);
  const box = $('lr-msgs');
  if (atRisk) fill(box, h('div', { class: 'lr-msg warn' }, 'Gestern lief nicht. Passiert. Heute zählt: aufstehen, duschen, ein bisschen lernen. Nie zweimal hintereinander.'));
  else if (st === 'full') fill(box, h('div', { class: 'lr-msg good' }, `Starker Tag. +${XP_FULL} XP Bonus kassiert.`));
  else if (st === 'min') fill(box, h('div', { class: 'lr-msg good' }, 'Minimum gesichert, die Serie lebt. Alles Weitere bringt dich weiter.'));
  else fill(box);
}

/* ---------- Jetzt dran ---------- */

function nextTasks() {
  const t = L.todayKey(); const done = new Set(L.peek(t).done); const win = L.prayWindows(t); const nm = L.nowMinFor(t);
  if (nowSkipDay !== t) { nowSkip = new Set(); nowSkipDay = t; nowPin = null; }
  const open = L.activeTasks(t).filter((x) => !done.has(x.id) && x.kind !== 'bonus' && !x.gym);
  const live = open.filter((x) => !x.prayer || (nm >= win[x.prayer][0] && nm < win[x.prayer][1]));
  const hr = nm / 60; const cur = hr < 12 ? 0 : hr < 18 ? 1 : 2;
  const secIdx = (x) => SECTIONS.findIndex((sc) => sc[0] === x.sec);
  const rank = (x) => { const i = secIdx(x); return i >= cur ? i - cur : 10 + i; };
  let out = [...live.filter((x) => x.prayer), ...live.filter((x) => !x.prayer).sort((a, b) => rank(a) - rank(b))];
  out = out.filter((x) => !nowSkip.has(x.id)).concat(out.filter((x) => nowSkip.has(x.id)));
  if (nowPin) { const p = open.find((x) => x.id === nowPin); if (p) out = [p, ...out.filter((x) => x.id !== p.id)]; else nowPin = null; }
  return out;
}
const sigOf = (list) => `${list[0] ? list[0].id : '-'}|${list.slice(1, 3).map((y) => y.id).join(',')}`;
const leftText = (x, t) => (x.prayer ? `noch ${L.fmtDur(L.prayWindows(t)[x.prayer][1] - L.nowMinFor(t))}` : '');
function nextPlan(t) { const ss = L.peek(t).study || []; for (let i = 0; i < ss.length; i++) if (!ss[i].ok) return { s: ss[i], i }; return null; }

function paintNow() {
  const t = L.todayKey(); const panel = $('lr-now');
  panel.hidden = viewDay !== t;
  if (panel.hidden || nowBusy) return;
  const tasks = L.activeTasks(t); const dn = new Set(L.peek(t).done);
  const list = nextTasks(); const x = list[0]; const sig = sigOf(list); const changed = sig !== nowSig; nowSig = sig;
  panel.classList.remove('won', 'sel');
  const head = h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h' }, 'Aktive Mission'), h('span', { class: 'lr-sp' }),
    h('span', { class: 'mono muted small', id: 'lr-nowmeta' }, `${tasks.filter((y) => dn.has(y.id)).length}/${tasks.length} erledigt`));
  if (!x) { fill(panel, head, h('div', { class: `lr-now-empty${changed ? ' lr-now-in' : ''}` }, 'Alles erledigt, was gerade dran ist. Ruh dich aus, du hast es dir verdient.')); return; }
  if (x.prayer) panel.classList.add('sel');
  const at = attrOf(x); const plan = x.study ? nextPlan(t) : null; const tm = plan ? plan.s.at : L.taskTime(x, t);
  const meta = h('div', { class: 'lr-now-meta mono' },
    tm ? h('span', { class: 'lr-tag' }, tm) : null,
    plan ? h('span', {}, L.fmtLen(plan.s.min) + (plan.s.sub ? ` · ${plan.s.sub}` : '')) : null,
    x.kind === 'min' ? h('span', { class: 'lr-tag min' }, 'MIN') : null,
    h('span', { style: `color:${at.color}` }, `+${XP[x.kind]} ${at.short}${x.study ? ' + Zeit' : ''}`),
    x.prayer ? h('span', { class: 'muted', id: 'lr-nowleft' }, leftText(x, t)) : null);
  const btn = h('button', { class: 'btn big lr-now-go', type: 'button' }, x.study && !plan ? '+  Eintragen' : '✓  Erledigt');
  btn.addEventListener('click', () => nowDone(x, btn));
  const sub = h('div', { class: 'lr-now-sub', id: 'lr-nowsub' },
    x.study ? h('button', { class: 'btn secondary', type: 'button', onclick: () => go('#/focus') }, 'Stoppuhr') : null,
    list.length > 1 ? h('button', { class: 'btn secondary', type: 'button', onclick: () => { if (Date.now() < nowReady) return; nowSkip.add(x.id); if (nowPin === x.id) nowPin = null; paintNow(); } }, 'Später') : null);
  const q = list.slice(1, 3);
  const queue = q.length ? h('div', { class: 'lr-now-q' }, h('span', { class: 'lbl' }, 'ALS NÄCHSTES · ANTIPPEN ZUM VORZIEHEN'),
    q.map((y) => { const ty = L.taskTime(y, t); return h('button', { type: 'button', onclick: () => { if (Date.now() < nowReady) return; nowPin = y.id; paintNow(); } }, h('span', {}, y.text), ty ? h('span', { class: 'mono' }, ty) : null); })) : null;
  const hx = hexEl('lr-now-hex');
  if (x.kind === 'min') hx.classList.add('k-min');
  fill(panel, head, h('div', { class: `lr-now-card${changed ? ' lr-now-in' : ''}` },
    h('div', { class: 'lr-now-top' }, hx, h('div', { style: 'flex:1;min-width:0;display:flex;flex-direction:column;gap:6px' }, h('div', { class: 'lr-now-name' }, x.text), meta)),
    x.study && !plan ? h('div', { class: 'lr-now-why' }, 'Sag einfach, wann du lernst und wie lange. Passt für jedes Fach.') : (x.why && !x.study ? h('div', { class: 'lr-now-why' }, x.why) : null),
    btn, sub.childNodes.length ? sub : null, queue));
  if (changed) nowReady = Date.now() + 350;
}

async function nowDone(x, btn) {
  if (nowBusy || Date.now() < nowReady) return;
  unlockAudio();
  const t = L.todayKey(); const xb = L.dayXp(t);
  let undo;
  if (x.study) {
    const plan = nextPlan(t);
    if (!plan) { openStudy(t); return; }
    nowBusy = true;
    const res = await L.changeStudy(t, (r) => { r.study[plan.i].ok = true; });
    effects(res, btn);
    undo = () => L.changeStudy(t, (r) => { if (r.study && r.study[plan.i]) r.study[plan.i].ok = false; });
  } else {
    if (L.peek(t).done.includes(x.id)) { paintNow(); return; }
    nowBusy = true;
    const res = await L.toggle(t, x, true);
    effects(res, btn);
    undo = () => L.toggle(t, x, false);
  }
  const panel = $('lr-now');
  if (!panel) { nowBusy = false; return; }
  panel.classList.add('won');
  btn.textContent = `✓  Erledigt · +${Math.max(0, L.dayXp(t) - xb)} XP`;
  paintHud(); paintMsgs(); paintPrayers(); paintDay();
  const ub = h('button', { class: 'btn secondary', type: 'button', onclick: () => { clearTimeout(nowTimer); nowBusy = false; nowPin = x.id; nowSig = ''; undo(); } }, 'Rückgängig');
  const sub = $('lr-nowsub');
  if (sub) fill(sub, ub); else btn.after(h('div', { class: 'lr-now-sub', id: 'lr-nowsub' }, ub));
  clearTimeout(nowTimer);
  nowTimer = setTimeout(() => { nowBusy = false; if (nowPin === x.id) nowPin = null; paint(); }, 1700);
}

function tickNow() {
  if (nowBusy || viewDay !== L.todayKey() || !root) return;
  const t = L.todayKey(); const list = nextTasks(); const x = list[0];
  if (sigOf(list) === nowSig) { const l = $('lr-nowleft'); if (l && x && x.prayer) l.textContent = leftText(x, t); return; }
  paintNow();
}

function effects(res, node) {
  if (res.gained > 0) { burstAt(node, res.gained); beep(988, 1); }
  dayMessage(res);
}

/* ---------- Prayers ---------- */

function paintPrayers() {
  const box = $('lr-prayers'); if (!box) return;
  const k = viewDay; const t = L.todayKey(); const p = L.prayTimes(k); const win = L.prayWindows(k);
  const done = new Set(L.peek(k).done); const isToday = k === t; const nm = isToday ? L.nowMinFor(k) : 99999;
  const friday = L.weekday(k) === 5;
  const row = h('div', { class: 'lr-pray' }, PRAYERS.map(([id, base]) => {
    const name = friday && id === 'dhuhr' ? 'Jumuʿa' : base;
    const w = win[id]; const ok = done.has(id); const active = isToday && nm >= w[0] && nm < w[1]; const missed = !ok && nm >= w[1];
    const c = h('button', { class: `lr-pc${ok ? ' ok' : ''}${active && !ok ? ' live' : ''}${missed ? ' late' : ''}`, 'aria-pressed': ok ? 'true' : 'false', 'aria-label': `${name} ${L.fmtMin(p[id])}` },
      h('span', { class: 'pn' }, name), h('span', { class: 'pt mono' }, L.fmtMin(p[id])), h('span', { class: 'ps mono' }, ok ? '✓' : active ? 'JETZT' : missed ? 'nachholen' : ''));
    c.addEventListener('click', async () => { unlockAudio(); const res = await L.toggle(k, L.taskById(id), !ok); if (!ok) effects(res, c); });
    return c;
  }));
  const nx = h('div', { class: 'lr-pray-next' });
  if (!isToday) nx.append(`Sonnenaufgang ${L.fmtMin(p.sunrise)} · Gebetszeiten für ${L.fmtDay(k)}`);
  else {
    const live = PRAYERS.find(([id]) => nm >= win[id][0] && nm < win[id][1]);
    const up = PRAYERS.find(([id]) => nm < win[id][0]);
    if (live && !done.has(live[0])) nx.append(h('b', {}, `Jetzt: ${live[1]}`), live[0] === 'fajr' ? ` · bis Sonnenaufgang ${L.fmtMin(p.sunrise)} (noch ${L.fmtDur(win.fajr[1] - nm)})` : ` · noch ${L.fmtDur(win[live[0]][1] - nm)}`);
    else if (up) nx.append(h('b', {}, `Nächstes: ${up[1]} um ${L.fmtMin(p[up[0]])}`), ` · in ${L.fmtDur(win[up[0]][0] - nm)}`);
    else nx.append(h('b', {}, `Fajr morgen um ${L.fmtMin(L.prayTimes(L.addDays(k, 1)).fajr)}`));
  }
  const quran = (L.lifeMeta().quran && L.lifeMeta().quran.page) || 0;
  const qPage = (d) => L.setQuranPage(quran + d);
  fill(box, h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h sel' }, 'Gebete'), h('span', { class: 'lr-sp' }), h('span', { class: 'mono muted small' }, `${L.config().city.name.toUpperCase()} · BERECHNET`)), row, nx,
    friday && isToday ? h('div', { class: 'lr-pray-next' }, h('b', {}, 'Freitag: '), 'das Freitagsgebet (Jumuʿa) statt Dhuhr, in der Moschee.') : null,
    h('div', { class: 'lr-quran' },
      h('span', { class: 'mono small' }, 'QURAN'),
      h('div', { class: 'lr-bar', style: 'flex:1' }, h('i', { style: `width:${quran / 6.04}%;background:var(--soul, var(--gold))` })),
      h('span', { class: 'mono small' }, `S. ${quran}/604`),
      h('button', { class: 'lr-q', type: 'button', 'aria-label': 'Quran eine Seite zurück', onclick: () => qPage(-1) }, '−'),
      h('button', { class: 'lr-q', type: 'button', 'aria-label': 'Quran eine Seite weiter', onclick: () => qPage(1) }, '+')),
    h('button', { class: 'btn secondary block small', type: 'button', onclick: openQibla }, `Qibla · ${Math.round(L.qiblaBearing())}°`));
}

/* ---------- The list of the day ---------- */

function paintDay() {
  const box = $('lr-day'); const t = L.todayKey();
  const prev = h('button', { 'aria-label': 'Vorheriger Tag', disabled: L.diffDays(t, viewDay) >= 60, onclick: () => { viewDay = L.addDays(viewDay, -1); paint(); } }, '‹');
  const next = h('button', { 'aria-label': 'Nächster Tag', disabled: viewDay >= t, onclick: () => { viewDay = L.addDays(viewDay, 1); paint(); } }, '›');
  const ds = L.status(viewDay);
  const tasks = L.activeTasks(viewDay); const done = new Set(L.peek(viewDay).done);
  const counted = tasks.filter((x) => x.kind !== 'bonus'); const n = counted.filter((x) => done.has(x.id)).length;
  const list = h('div', { class: 'lr-list' });
  for (const [sec, label] of SECTIONS) {
    const items = tasks.filter((x) => x.sec === sec);
    if (!items.length) continue;
    const secN = items.filter((x) => done.has(x.id)).length; const full = secN === items.length;
    list.append(h('div', { class: `lr-sec${full ? ' full' : ''}` }, h('span', {}, label + (full ? ' ✓' : '')), h('i', {}), h('b', {}, `${secN}/${items.length}`)));
    for (const task of items) {
      if (task.study) { studyRows(list, task, viewDay, done); continue; }
      list.append(...taskRow(task, viewDay, done.has(task.id)));
    }
  }
  fill(box,
    h('div', { class: 'lr-daynav' }, prev, h('div', { class: 'd' }, viewDay === t ? `Heute · ${L.WDL[L.weekday(t)]}` : L.fmtDay(viewDay)), next),
    h('div', { class: 'lr-row' }, h('span', { class: `lr-state ${ds}` }, { full: 'Stark', min: 'Minimum', miss: 'Verpasst', open: 'Läuft', none: 'Vor dem Start' }[ds]),
      h('span', { class: 'lr-sp' }), h('span', { class: 'mono muted small' }, `${n}/${counted.length} · ${L.dayXp(viewDay)} XP`)),
    h('div', { class: 'lr-bar' }, h('i', { style: `width:${counted.length ? n / counted.length * 100 : 0}%` })),
    list,
    h('button', { class: 'btn ghost small', type: 'button', onclick: () => openDebrief(viewDay) }, 'Tagesbericht ›'),
    h('p', { class: 'muted small', style: 'margin:0' }, h('span', { class: 'lr-tag min' }, 'MIN'),
      ' ist dein Sicherheitsnetz: Aufstehen, Duschen, Lernen. Nur die geschafft heißt, die Serie bleibt. Ein verpasster Tag beendet sie nicht, zwei hintereinander schon. „Gym“ hakt sich von selbst ab, wenn du ein Training beendest.'));
}

function tagsFor(task, k, why) {
  const at = attrOf(task); const tm = L.taskTime(task, k);
  return h('div', { class: 'lr-tags' },
    tm ? h('span', { class: 'lr-tag' }, tm) : null,
    task.kind === 'min' ? h('span', { class: 'lr-tag min' }, 'MIN') : null,
    h('span', { class: 'lr-xp', style: `color:${at.color}` }, `+${XP[task.kind]} ${at.short}`),
    why ? h('button', { class: 'lr-q', type: 'button', 'aria-label': 'Warum das hilft', onclick: (ev) => { ev.stopPropagation(); why.hidden = !why.hidden; } }, '?') : null);
}

function taskRow(task, k, on) {
  const why = task.why ? h('div', { class: 'lr-why', hidden: true }, task.why) : null;
  const hx = hexEl();
  const row = h('div', {
    class: `lr-item k-${task.kind}${task.prayer ? ' k-sel' : ''}${on ? ' done' : ''}${justOn === task.id ? ' just' : ''}`,
    role: 'checkbox', 'aria-checked': on ? 'true' : 'false', tabindex: '0',
  }, hx, h('span', { class: 't' }, task.text), tagsFor(task, k, why));
  const flip = async () => {
    unlockAudio();
    const turnOn = !L.peek(k).done.includes(task.id);
    justOn = turnOn ? task.id : null;
    const res = await L.toggle(k, task, turnOn);
    if (turnOn) effects(res, hx);
  };
  row.addEventListener('click', (ev) => { if (!ev.target.closest('.lr-q')) flip(); });
  row.addEventListener('keydown', (ev) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); flip(); } });
  return why ? [row, why] : [row];
}

function studyRows(list, task, k, done) {
  const on = done.has(task.id); const r = L.peek(k); const ss = r.study || []; const mins = L.studyMin(k);
  const why = task.why ? h('div', { class: 'lr-why', hidden: true }, task.why) : null;
  const row = h('div', { class: `lr-item k-${task.kind}${on ? ' done' : ''}${justOn === task.id ? ' just' : ''}`, role: 'button', tabindex: '0', 'aria-label': 'Lernen eintragen' },
    hexEl(), h('div', { class: 't' }, task.text, h('span', { class: 'ssub' }, mins ? `${L.fmtLen(mins)} gelernt · tippen für mehr` : ss.length ? 'Geplant · tippen für mehr' : 'Tippen: wann und wie lange?')),
    tagsFor(task, k, why));
  row.addEventListener('click', (ev) => { if (!ev.target.closest('.lr-q')) openStudy(k); });
  list.append(row);
  if (why) list.append(why);
  ss.forEach((x, i) => {
    const hx = h('button', { type: 'button', class: 'shx', 'aria-label': x.ok ? 'Nicht erledigt' : 'Abhaken' });
    hx.innerHTML = HEX;
    hx.addEventListener('click', async () => {
      unlockAudio();
      const turnOn = !x.ok;
      justStudy = turnOn ? i : null;
      const res = await L.changeStudy(k, (rr) => { rr.study[i].ok = turnOn; });
      if (turnOn) effects(res, hx);
    });
    const tx = h('button', { type: 'button', class: 'stx', 'aria-label': 'Bearbeiten', onclick: () => openStudy(k, { idx: i }) },
      h('span', { class: 'mono' }, x.at || '–'), h('span', {}, L.fmtLen(x.min)), x.sub ? h('b', {}, x.sub) : null, x.ok ? null : h('em', {}, 'GEPLANT'), h('i', {}, '✎'));
    list.append(h('div', { class: `lr-srow${x.ok ? ' ok' : ''}` }, hx, tx));
  });
  if ((r.blocks || 0) > 0) list.append(h('div', { class: 'lr-srow ok mono small', style: 'padding:9px 12px' }, `Fokus-Timer: ${r.blocks} × 50 Min`));
}

/** The sheet to enter (or change) study time: when, how long, which subject. */
export function openStudy(k, opts = {}) {
  const isToday = k === L.todayKey(); const list = L.peek(k).study || []; const ex = opts.idx != null ? list[opts.idx] : null; const n = new Date();
  let at = ex ? ex.at : (isToday ? `${L.pad(n.getHours())}:${L.pad(Math.floor(n.getMinutes() / 5) * 5)}` : '16:00');
  let min = ex ? ex.min : 60;
  let sub = ex ? (ex.sub || '') : (opts.sub || '');
  openSheet((close) => {
    const tin = h('input', { type: 'time', value: at, 'aria-label': 'Wann' });
    const onT = () => { if (tin.value) { at = tin.value; upd(); } };
    tin.addEventListener('input', onT); tin.addEventListener('change', onT);
    const durs = h('div', { class: 'lr-chipset' }); const val = h('b', { class: 'mono', style: 'flex:1;text-align:center;font-size:22px' });
    const stp = h('div', { class: 'row', style: 'align-items:center' },
      h('button', { class: 'btn secondary step fixed', type: 'button', style: 'width:64px', 'aria-label': '5 Minuten weniger', onclick: () => { min = Math.max(5, min - 5); upd(); } }, '−'), val,
      h('button', { class: 'btn secondary step fixed', type: 'button', style: 'width:64px', 'aria-label': '5 Minuten mehr', onclick: () => { min = Math.min(720, min + 5); upd(); } }, '+'));
    const subs = h('div', { class: 'lr-chipset' });
    const sin = h('input', { type: 'text', value: sub, placeholder: 'Fach, z. B. Mathe', maxlength: 30, autocapitalize: 'words', autocomplete: 'off', 'aria-label': 'Fach' });
    sin.addEventListener('input', () => { sub = sin.value; updSubs(); });
    const hint = h('div', { class: 'lr-hint' }); const save = h('button', { type: 'button', class: 'btn block big' }, 'Speichern');
    const planned = () => isToday && !(ex && ex.ok) && L.toMin(at) > L.nowMinFor(k);
    function upd() {
      fill(durs, [15, 30, 45, 60, 90, 120, 180].map((d) => h('button', { type: 'button', class: `lr-ch${d === min ? ' on' : ''}`, onclick: () => { min = d; upd(); } }, L.fmtLen(d))));
      val.textContent = L.fmtLen(min);
      const p = planned();
      hint.textContent = p ? 'Liegt noch vor dir: wird als Plan gespeichert. Hak es ab, wenn du fertig bist.' : 'Zählt sofort als gelernt.';
      save.textContent = p ? 'Plan speichern' : '✓  Speichern';
    }
    function updSubs() {
      const cur = sub.trim().toLowerCase();
      fill(subs, L.recentSubjects().map((x) => h('button', { type: 'button', class: `lr-ch${x.toLowerCase() === cur ? ' on' : ''}`, onclick: () => { sub = x.toLowerCase() === cur ? '' : x; sin.value = sub; updSubs(); } }, x)));
    }
    save.addEventListener('click', async () => {
      unlockAudio();
      const ok = !planned(); const entry = { at, min, sub: sub.trim(), ok };
      close();
      const label = L.fmtLen(min) + (entry.sub ? ` ${entry.sub}` : '');
      const res = await L.changeStudy(k, (r) => { if (ex) r.study[opts.idx] = entry; else r.study.push(entry); });
      if (res.gained > 0) { burstAt(null, res.gained); beep(988, 1); }
      if (!dayMessage(res)) lrToast(ok ? `Eingetragen: ${label}` : `Geplant: ${at} · ${label}`, ok ? 'var(--green, #5E9E80)' : undefined);
    });
    upd(); updSubs();
    return [
      h('h3', {}, ex ? 'Lernen bearbeiten' : 'Lernen eintragen'),
      h('div', { class: 'lr-fl' }, 'Wann?'), tin,
      h('div', { class: 'lr-fl' }, 'Wie lange?'), durs, h('div', { style: 'height:8px' }), stp,
      h('div', { class: 'lr-fl' }, 'Fach (optional)'), subs, h('div', { style: 'height:8px' }), sin,
      hint, save,
      h('div', { class: 'row', style: 'margin-top:10px' },
        h('button', { class: 'btn secondary', type: 'button', onclick: close }, 'Abbrechen'),
        ex ? h('button', { class: 'btn danger', type: 'button', onclick: async () => { close(); await L.changeStudy(k, (r) => { r.study.splice(opts.idx, 1); }); lrToast('Gelöscht'); } }, 'Löschen') : null),
    ];
  });
}

/* ---------- Exams ---------- */

function paintExams() {
  const box = $('lr-exams'); const t = L.todayKey();
  const up = (L.lifeMeta().exams || []).filter((e) => e.date >= t).sort((a, b) => (a.date < b.date ? -1 : 1));
  fill(box,
    h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h' }, 'Prüfungen'), h('span', { class: 'lr-sp' }),
      h('button', { class: 'btn secondary small fixed', type: 'button', onclick: addExam }, '+ Prüfung')),
    up.length ? up.map((e) => {
      const d = L.diffDays(e.date, t);
      return h('div', { class: 'lr-exam' }, h('div', { class: `days mono${d <= 3 ? ' hot' : ''}` }, String(d)),
        h('div', { style: 'flex:1;min-width:0' }, h('div', { style: 'font-weight:700;font-size:18px' }, e.subject),
          h('div', { class: 'muted small' }, d === 0 ? 'Heute. Du bist vorbereitet.' : `${d === 1 ? 'Morgen · ' : 'Tage bis '}${L.fmtDay(e.date)}`),
          d > 0 ? h('div', { class: 'mono small', style: 'color:var(--info, var(--muted))' }, `Schon gelernt für ${e.subject}: ${L.fmtLen(L.subjMin(e.subject))}`
            + (e.targetHours ? ` von ${e.targetHours} Std` : '')) : null,
          d > 0 && e.targetHours ? examProgress(e, d) : null),
        h('button', { class: 'x', type: 'button', 'aria-label': `${e.subject} entfernen`, onclick: async () => { if (await confirmSheet(`Prüfung „${e.subject}“ entfernen?`, 'Entfernen', { danger: true })) L.removeExam(e.id); } }, '×'));
    }) : h('div', { class: 'muted small' }, 'Noch keine Prüfung eingetragen. Trag Fach und Datum ein, dann läuft hier der Countdown und du siehst, wie viel du dafür schon gelernt hast.'));
}

/** "12 von 20 Std · noch 2 Std pro Tag" as a bar. */
function examProgress(e, daysLeft) {
  const done = L.subjMin(e.subject) / 60; const left = Math.max(0, e.targetHours - done);
  return h('div', {},
    h('div', { class: 'lr-bar', style: 'margin:6px 0 4px' }, h('i', { style: `width:${Math.min(100, done / e.targetHours * 100)}%` })),
    h('div', { class: 'mono small muted' }, left > 0 ? `noch ${L.fmtLen(left * 60)} · ${L.fmtLen(left * 60 / daysLeft)} pro Tag` : 'Ziel erreicht ✓'));
}

function addExam() {
  openSheet((close) => {
    const subject = h('input', { type: 'text', placeholder: 'Fach, z. B. Mathe', maxlength: 40, autocapitalize: 'words', autocomplete: 'off', 'aria-label': 'Fach' });
    const date = h('input', { type: 'date', value: L.addDays(L.todayKey(), 7), min: L.todayKey(), 'aria-label': 'Datum' });
    const hours = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'z. B. 20', 'aria-label': 'Ziel-Stunden' });
    return [
      h('h3', {}, 'Prüfung eintragen'),
      h('div', { class: 'lr-fl' }, 'Fach'), subject,
      h('div', { class: 'lr-fl' }, 'Datum'), date,
      h('div', { class: 'lr-fl' }, 'Wie viele Stunden willst du dafür lernen? (freiwillig)'), hours,
      h('div', { style: 'height:12px' }),
      h('button', { class: 'btn block big', type: 'button', onclick: async () => {
        const s = subject.value.trim();
        if (!s || !date.value) { lrToast('Fach und Datum eintragen'); return; }
        close(); await L.addExam(s, date.value, Math.round(parseFloat(String(hours.value).replace(',', '.')) || 0)); lrToast(`Eingetragen: ${s}`);
      } }, 'Speichern'),
    ];
  });
}

/* ---------- Ramadan ---------- */

function paintRamadan() {
  const box = $('lr-ramadan'); const t = L.todayKey();
  box.hidden = !L.isRamadan(t) || viewDay !== t;
  if (box.hidden) return;
  const p = L.prayTimes(t); const nm = L.nowMinFor(t);
  const next = nm < p.fajr ? ['Suhur endet', p.fajr] : nm < p.maghrib ? ['Iftar', p.maghrib] : ['Suhur endet morgen', L.prayTimes(L.addDays(t, 1)).fajr + 1440];
  fill(box,
    h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h sel' }, 'Ramadan'), h('span', { class: 'lr-sp' }), h('span', { class: 'mono muted small' }, L.hijriText(t).toUpperCase())),
    h('div', { class: 'lr-fast' },
      h('div', {}, h('span', { class: 'mono small muted' }, 'SUHUR BIS'), h('b', { class: 'mono' }, L.fmtMin(p.fajr))),
      h('div', {}, h('span', { class: 'mono small muted' }, 'IFTAR'), h('b', { class: 'mono' }, L.fmtMin(p.maghrib)))),
    h('div', { class: 'lr-pray-next' }, h('b', {}, `${next[0]} in ${L.fmtDur(next[1] - nm)}`), ' · Training am besten nach dem Iftar.'));
}

/* ---------- Debrief: the day in short, from 20:00 ---------- */

function paintDebrief() {
  const box = $('lr-debrief'); const t = L.todayKey();
  const hour = new Date().getHours();
  box.hidden = viewDay !== t || (hour < 20 && hour >= 4);
  if (box.hidden) return;
  const st = L.status(t);
  fill(box,
    h('div', { class: 'lr-row' }, h('h2', { class: 'lr-h' }, 'Debrief'), h('span', { class: 'lr-sp' }), h('span', { class: 'mono muted small' }, 'TAGESBERICHT')),
    h('div', { class: 'lr-msg' }, st === 'full' ? 'Starker Tag. Alles drin.' : st === 'min' ? 'Minimum geschafft, die Serie lebt.' : 'Das Minimum fehlt noch. Ein paar Minuten reichen.'),
    h('button', { class: 'btn secondary block', type: 'button', onclick: () => openDebrief(t) }, 'Tagesbericht öffnen'));
}

export function openDebrief(k) {
  const tasks = L.activeTasks(k); const done = new Set(L.peek(k).done);
  const counted = tasks.filter((x) => x.kind !== 'bonus');
  const missedMin = tasks.filter((x) => x.kind === 'min' && !done.has(x.id));
  const open = counted.filter((x) => !done.has(x.id) && x.kind !== 'min');
  const prayers = PRAYERS.filter(([id]) => done.has(id)).length;
  const r = L.peek(k); const { s } = L.streak();
  const line = (label, value) => h('div', { class: 'lr-plan-row' }, h('span', {}, label), h('b', {}, value));
  openSheet((close) => [
    h('h3', {}, `Debrief · ${L.fmtDay(k)}`),
    line('Ergebnis', { full: 'Starker Tag', min: 'Minimum', miss: 'Verpasst', open: 'Läuft noch', none: '–' }[L.status(k)]),
    line('XP', `${L.dayXp(k)} XP`),
    line('Aufgaben', `${counted.filter((x) => done.has(x.id)).length} von ${counted.length}`),
    line('Gebete', `${prayers} von 5`),
    line('Gelernt', L.studyMin(k) ? L.fmtLen(L.studyMin(k)) : '–'),
    line('Training', r.sets ? `${r.sets} harte Sätze` : (done.has('gymO') || done.has('gymU') ? 'erledigt' : '–')),
    line('Serie', `${s} ${s === 1 ? 'Tag' : 'Tage'}`),
    missedMin.length ? line('Fehlt (MIN)', missedMin.map((x) => x.text).join(', ')) : null,
    open.length ? line('Offen', open.map((x) => x.text).join(', ')) : null,
    line('Morgen', `Aufstehen ${L.config().wake}`),
    h('button', { class: 'btn block', type: 'button', style: 'margin-top:12px', onclick: close }, 'Gute Nacht'),
  ]);
}
