// screens/focus.js — "Fokus": a stopwatch for studying. When stopped it enters
// when you started and how long it went (any subject). Every 50 minutes it
// reminds you to take a short break. The screen stays on while it runs.

import { h, fill } from '../util.js';
import * as L from '../life/core.js';
import { CONFIG } from '../life/plan.js';
import { lrToast, beep, unlockAudio, burstAt } from '../life/fx.js';
import { dayMessage } from '../life/events.js';
import { setWakeLock, flashScreen } from '../device.js';
import { openStudy } from './today.js';

const KEY = 'lr.stopwatch';
let timer = { running: false, startAt: 0, since: 0, acc: 0, sub: '', goal: '', reminded: 0, breakUntil: 0 };
try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && typeof x.acc === 'number') timer = { ...timer, ...x }; } catch { /* */ }
const saveT = () => { try { localStorage.setItem(KEY, JSON.stringify(timer)); } catch { /* */ } };
const elapsed = () => timer.acc + (timer.running ? Date.now() - timer.since : 0);
const BREAK_MS = CONFIG.focusMin * 60000;
const PAUSE_MIN = 10;              // the break after a block

/** Is the stopwatch running (app.js keeps the screen on then)? */
export function stopwatchRunning() { return timer.running; }
if (timer.running) setWakeLock(true, 'study');          // the app was closed while it ran

let root = null;

export async function render(container) {
  root = container;
  const arc = '<svg viewBox="0 0 120 120" aria-hidden="true"><g class="lr-spin"><circle cx="60" cy="60" r="57" fill="none" stroke="var(--violet, var(--line))" stroke-width=".6" stroke-dasharray="2 6" opacity=".7"/></g>'
    + '<circle cx="60" cy="60" r="50" fill="none" stroke="var(--panel2, var(--line))" stroke-width="7"/>'
    + '<circle id="lr-tarc" cx="60" cy="60" r="50" fill="none" stroke="var(--cyan, var(--text))" stroke-width="7" stroke-dasharray="314.16" stroke-dashoffset="314.16" transform="rotate(-90 60 60)"/></svg>';
  const ring = h('div', { class: 'lr-ring' });
  ring.innerHTML = `${arc}<div class="center"><div class="lr-clock" id="lr-tclock">00:00</div><div class="mono muted small" id="lr-tsub"></div></div>`;
  const subIn = h('input', { type: 'text', id: 'lr-tsubin', placeholder: 'Fach eingeben, z. B. Mathe', maxlength: 30, autocapitalize: 'words', autocomplete: 'off', 'aria-label': 'Fach' });
  subIn.addEventListener('input', () => { timer.sub = subIn.value; saveT(); paintSubs(); tick(); });
  let armT = null;
  const reset = h('button', { class: 'btn secondary', id: 'lr-treset', type: 'button' }, 'Verwerfen');
  reset.addEventListener('click', () => {
    if (reset.dataset.arm) { clearTimeout(armT); delete reset.dataset.arm; reset.textContent = 'Verwerfen'; swReset(); lrToast('Verworfen.'); }
    else { reset.dataset.arm = '1'; reset.textContent = 'Wirklich?'; armT = setTimeout(() => { delete reset.dataset.arm; reset.textContent = 'Verwerfen'; }, 3000); }
  });
  const goalIn = h('input', { type: 'text', id: 'lr-tgoal', placeholder: 'z. B. Kapitel 3, Aufgaben 1–5', maxlength: 60, autocomplete: 'off', 'aria-label': 'Ziel dieser Einheit' });
  goalIn.value = timer.goal || '';
  goalIn.addEventListener('input', () => { timer.goal = goalIn.value; saveT(); });
  fill(container, h('div', { class: 'life' },
    h('h1', {}, 'Fokus'),
    h('section', { class: 'card lr-panel lr-timer', id: 'lr-timer' },
      h('div', { class: 'lr-phase', id: 'lr-tphase' }, 'BEREIT'),
      ring,
      h('div', { class: 'lr-break', id: 'lr-tbreak', hidden: true },
        h('div', { class: 'mono small' }, 'PAUSE'), h('div', { class: 'lr-break-clock mono', id: 'lr-tbreakclock' }, '10:00'),
        h('div', { class: 'small muted' }, 'Aufstehen, Wasser, Fenster. Kein Handy.'),
        h('button', { class: 'btn block', type: 'button', onclick: endBreak }, 'Weiter lernen')),
      h('button', { class: 'btn secondary block', id: 'lr-tbreakbtn', type: 'button', hidden: true, onclick: startBreak }, `Pause starten (${PAUSE_MIN} Min)`),
      h('div', { style: 'align-self:stretch;text-align:left' },
        h('div', { class: 'lr-fl' }, 'Ziel dieser Einheit'), goalIn,
        h('div', { class: 'lr-fl' }, 'Fach (optional)'), h('div', { class: 'lr-chipset', id: 'lr-tsubs' }), h('div', { style: 'height:8px' }), subIn),
      h('div', { class: 'row', style: 'align-self:stretch' },
        h('button', { class: 'btn big', id: 'lr-tstart', type: 'button', onclick: () => { unlockAudio(); if (timer.running) swPause(); else swStart(); } }, 'Start')),
      h('div', { class: 'row', style: 'align-self:stretch' },
        h('button', { class: 'btn', id: 'lr-tstop', type: 'button', onclick: swStop }, 'Stopp & eintragen'), reset),
      h('p', { class: 'muted small', style: 'margin:0' }, `Die Stoppuhr misst, wie lange du lernst, egal welches Fach. Beim Stoppen wird eingetragen, wann du angefangen hast und wie lange es ging. Alle ${CONFIG.focusMin} Minuten erinnert sie dich an eine kurze Pause. Der Bildschirm bleibt an.`),
      h('button', { class: 'btn secondary block', type: 'button', onclick: () => openStudy(L.todayKey(), { sub: timer.sub || '' }) }, 'Ohne Stoppuhr eintragen')),
    h('section', { class: 'card lr-panel' },
      h('h2', { class: 'lr-h' }, 'Vor dem Start'),
      h('ul', { class: 'lr-prep' },
        h('li', {}, 'Am Schreibtisch, nicht im Bett.'),
        h('li', {}, 'Handy in ein anderes Zimmer (die Stoppuhr läuft weiter, auch wenn das Handy gesperrt ist).'),
        h('li', {}, 'Eine konkrete Aufgabe für diese Einheit, z. B. „Kapitel 3, Aufgaben 1–5“.'),
        h('li', {}, 'Pause: aufstehen, Wasser, Fenster. Kein Handy.')))));
  paintSubs();
  tick();
  const iv = setInterval(tick, 500);
  return () => { clearInterval(iv); root = null; };
}

function $(id) { return root && root.querySelector(`#${id}`); }

function swStart() {
  if (timer.running) return;
  const n = Date.now();
  if (!timer.startAt) { timer.startAt = n; timer.acc = 0; timer.reminded = 0; timer.lastBreakAt = 0; }
  timer.since = n; timer.running = true; timer.breakUntil = 0; saveT();
  setWakeLock(true, 'study');
  tick();
}
function swPause() { if (!timer.running) return; timer.acc = elapsed(); timer.running = false; saveT(); setWakeLock(false, 'study'); tick(); }
function swReset(keepGoal = true) {
  timer = { running: false, startAt: 0, since: 0, acc: 0, sub: timer.sub, goal: keepGoal ? timer.goal : '', reminded: 0, breakUntil: 0, lastBreakAt: 0 };
  saveT(); setWakeLock(false, 'study'); tick();
}
// the break: the stopwatch pauses, a 10-minute countdown runs; the next block starts after it
function startBreak() { swPause(); timer.breakUntil = Date.now() + PAUSE_MIN * 60000; timer.breakDone = false; timer.lastBreakAt = timer.acc; timer.reminded = 0; saveT(); setWakeLock(true, 'study'); tick(); }
function endBreak() { swStart(); }
async function swStop() {
  if (!timer.startAt) return;
  const ms = elapsed(); const m = Math.round(ms / 60000); const st = timer.startAt; const sub = (timer.sub || '').trim();
  const goal = (timer.goal || '').trim();
  swReset(m < 1);                        // a saved session takes its goal with it
  const goalIn = $('lr-tgoal'); if (goalIn && m >= 1) goalIn.value = '';
  if (m < 1) { lrToast('Unter einer Minute, nicht eingetragen.'); return; }
  const d = new Date(st); const k = L.dayKeyAt(st);
  const entry = { at: `${L.pad(d.getHours())}:${L.pad(d.getMinutes())}`, min: m, sub, ok: true, ...(goal ? { goal } : {}) };
  const res = await L.changeStudy(k, (r) => {
    // a planned session of the same subject becomes this one
    const p = r.study.findIndex((x) => !x.ok && (!sub || !x.sub || x.sub.toLowerCase() === sub.toLowerCase()));
    if (p >= 0) { entry.sub = entry.sub || r.study[p].sub || ''; r.study[p] = entry; } else r.study.push(entry);
  });
  if (res.gained > 0) { burstAt($('lr-tclock'), res.gained); beep(988, 1); }
  if (!dayMessage(res)) lrToast(`Eingetragen: ${L.fmtLen(m)}${sub ? ` ${sub}` : ''}`, 'var(--green, #5E9E80)');
}

function paintSubs() {
  const w = $('lr-tsubs'); if (!w) return;
  const cur = (timer.sub || '').trim().toLowerCase();
  fill(w, L.recentSubjects().map((x) => h('button', { type: 'button', class: `lr-ch${x.toLowerCase() === cur ? ' on' : ''}`, onclick: () => { timer.sub = x.toLowerCase() === cur ? '' : x; saveT(); paintSubs(); tick(); } }, x)));
  const inp = $('lr-tsubin');
  if (inp && document.activeElement !== inp) inp.value = timer.sub || '';
}

function tick() {
  if (!root) return;
  const ms = elapsed(); const run = timer.running; const idle = !timer.startAt;
  const hh = Math.floor(ms / 3600000); const mm = Math.floor(ms % 3600000 / 60000); const ss = Math.floor(ms % 60000 / 1000);
  $('lr-tclock').textContent = hh ? `${hh}:${L.pad(mm)}:${L.pad(ss)}` : `${L.pad(mm)}:${L.pad(ss)}`;
  const col = run ? 'var(--cyan, var(--ok))' : idle ? 'var(--violet, var(--muted))' : 'var(--yellow, var(--warn))';
  const panel = $('lr-timer');
  panel.style.setProperty('--tc', col); panel.classList.toggle('running', run);
  $('lr-tphase').textContent = run ? 'LERNT' : idle ? 'BEREIT' : 'PAUSE';
  const arcEl = root.querySelector('#lr-tarc');
  arcEl.setAttribute('stroke', col);
  const sinceBreak = ms - (timer.lastBreakAt || 0);      // the ring fills up over a block of 50 minutes
  arcEl.setAttribute('stroke-dashoffset', String(314.16 * (1 - Math.min(1, sinceBreak / BREAK_MS))));
  const today = L.studyMin(L.todayKey());
  $('lr-tsub').textContent = (timer.sub && !idle ? `${timer.sub} · ` : '') + (today ? `heute ${L.fmtLen(today)} gelernt` : 'heute noch nichts eingetragen');
  const sb = $('lr-tstart'); const lbl = run ? 'Pause' : idle ? 'Start' : 'Weiter';
  if (sb.textContent !== lbl) sb.textContent = lbl;
  $('lr-tstop').parentNode.hidden = idle;
  const breakLeft = timer.breakUntil ? timer.breakUntil - Date.now() : 0;
  const onBreak = breakLeft > 0;
  $('lr-tbreak').hidden = !timer.breakUntil;
  if (timer.breakUntil) {
    $('lr-tbreakclock').textContent = onBreak ? `${L.pad(Math.floor(breakLeft / 60000))}:${L.pad(Math.floor(breakLeft % 60000 / 1000))}` : 'VORBEI';
    if (!onBreak && !timer.breakDone) { timer.breakDone = true; saveT(); flashScreen(); beep(988, 2); lrToast('Pause vorbei. Weiter geht’s.'); }
  }
  // after a block of 50 minutes: the break button (and once a reminder)
  const due = run && sinceBreak >= BREAK_MS && !timer.breakUntil;
  $('lr-tbreakbtn').hidden = !due;
  if (due && !timer.reminded) { timer.reminded = 1; saveT(); beep(880, 3); lrToast(`${CONFIG.focusMin} Minuten am Stück. Zeit für eine Pause.`); }
}
