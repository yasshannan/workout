// life/core.js — the data and rules of the "Heute" part (from Life Reset).
//
// Every day is one record in the "days" store: { date, done: [task ids],
// study: [{ at, min, sub, ok }], updatedAt }. A few values for the whole part
// (first day, best streak, seen achievements, exams) live in meta "life".
// Everything is kept in memory after start-up, so the screens can work it out
// at once; each change is saved straight away.

import * as db from '../db.js';
import { uuid, nowIso } from '../util.js';
import { CUT, CONFIG, XP, XP_FULL, RANKS, TASKS, FAST_TASK, GYM_DAYS, ATTRS, PRAYERS } from './plan.js';
import { prayerTimes } from './prayer.js';

/* ---------- Days and times ---------- */

export const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const MON = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayKeyAt = (ts) => keyOf(new Date(ts - CUT * 3600e3));
export const todayKey = () => dayKeyAt(Date.now());
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
export const diffDays = (a, b) => Math.round((parseKey(a) - parseKey(b)) / 864e5);
export const weekday = (k) => parseKey(k).getDay();
export const fmtDay = (k) => { const d = parseKey(k); return `${WDL[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
export const fmtMin = (m) => { const v = ((m % 1440) + 1440) % 1440; return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };
export const fmtDur = (m) => { const v = Math.max(0, Math.round(m)); const hh = Math.floor(v / 60); const r = v % 60; return hh ? `${hh} Std ${r} Min` : `${r} Min`; };
export const fmtLen = (m) => {
  const v = Math.round(m || 0);
  if (v < 60) return `${v} Min`;
  if (v % 30 === 0) return `${(v / 60).toLocaleString('de-AT')} Std`;
  return `${Math.floor(v / 60)} Std ${v % 60} Min`;
};
export const shortLen = (m) => (!m ? '–' : m < 60 ? `${m}m` : `${(Math.round(m / 6) / 10).toLocaleString('de-AT')}h`);
/** "07:30" → minutes, where times before 4 o'clock count as the end of the day. */
export const toMin = (t) => { const [hh, mm] = String(t || '0:0').split(':').map(Number); const v = (hh || 0) * 60 + (mm || 0); return (hh || 0) < CUT ? v + 1440 : v; };
/** Minutes since midnight of day k (after midnight it is still the day before: 24:30 = 1470). */
export function nowMinFor(k) {
  const n = new Date();
  let m = n.getHours() * 60 + n.getMinutes();
  if (keyOf(n) !== k) m += 1440;
  return m;
}

/* ---------- State ---------- */

let life = null;          // { startDate, best, badgesSeen, exams, quran, updatedAt }
let days = {};            // date → day record
let plan = {};            // your changes to the plan (meta "lifePlan"), see config() and allTasks()
const listeners = new Set();

/** Read everything once at start-up. */
export async function loadLife() {
  days = {};
  for (const record of await db.getAll('days')) days[record.date] = record;
  const saved = await db.getMeta('life', null);
  life = { startDate: todayKey(), best: 0, badgesSeen: null, exams: [], ...(saved || {}) };
  if (!saved) await saveLife();
  plan = (await db.getMeta('lifePlan', null)) || {};
  rebuildTasks();
  return life;
}

/* ---------- The plan: your changes on top of plan.js ---------- *
 * lifePlan = {
 *   times:    { wake, phone, bed }                  other times than in plan.js
 *   city:     { name, lat, lng }, asrFactor: 2 | 1, offsets: { fajr: 0, … } (minutes)
 *   hidden:   { taskId: 'YYYY-MM-DD' }              not shown from that day on (earlier days keep it)
 *   renamed:  { taskId: 'text' }
 *   custom:   [ { id, text, kind, sec, attr, days?, since } ]   your own tasks
 *   gym:      [ { from: 'YYYY-MM-DD', gymO: [1, 4], gymU: [2, 5] } ]   gym days, each from a day on
 *   ramadan:  'auto' | 'on' | 'off'
 * }
 * Changes only count from the day they are made: past days keep their result. */

let taskList = [];
let taskMap = {};
function rebuildTasks() {
  const hidden = plan.hidden || {}; const renamed = plan.renamed || {};
  taskList = [...TASKS, ...(plan.custom || []), FAST_TASK].map((t) => ({
    ...t, ...(renamed[t.id] ? { text: renamed[t.id] } : {}), ...(hidden[t.id] ? { until: hidden[t.id] } : {}),
  }));
  taskMap = Object.fromEntries(taskList.map((t) => [t.id, t]));
  for (const k of Object.keys(prayCache)) delete prayCache[k];
}
export function lifePlan() { return plan; }
export async function savePlan(patch) {
  plan = { ...plan, ...patch, updatedAt: nowIso() };
  await db.setMeta('lifePlan', plan);
  rebuildTasks();
  changed();
}
/** Put the plan from an import file in place (only called by backup.js). */
export async function setPlanFromImport(other) {
  if (!other || (plan.updatedAt && other.updatedAt <= plan.updatedAt)) return;
  plan = other;
  await db.setMeta('lifePlan', plan);
  rebuildTasks();
}
/** Times, place and prayer settings: plan.js with your changes. */
export function config() {
  return {
    ...CONFIG, ...(plan.times || {}),
    city: plan.city || CONFIG.city,
    asrFactor: plan.asrFactor || CONFIG.asrFactor,
    offsets: plan.offsets || {},
  };
}
/** Every task (also hidden ones and your own), with your names. */
export function allTasks() { return taskList; }
export function taskById(id) { return taskMap[id]; }
/** The weekdays of a gym task on day k (the schedule that was valid then). */
export function gymDays(id, k) {
  let found = null;
  for (const g of plan.gym || []) if (g.from <= k && (!found || g.from >= found.from)) found = g;
  return (found && found[id]) || GYM_DAYS[id] || [];
}
/** For the export file: what each task id means, so the Windows app can name it. */
export function taskCatalog() {
  const k = todayKey();
  return taskList.map((t) => ({ ...t, wd: taskDays(t, k) })).map(({ id, text, kind, sec, attr, prayer, wd, since, until, study, gym, restDays, fast }) => ({
    id, text, kind, section: sec, attr,
    ...(prayer ? { prayer } : {}),
    ...(gym ? { days: gymDays(id, k) } : restDays ? { days: [0, 1, 2, 3, 4, 5, 6].filter((d) => !gymDays('gymO', k).includes(d) && !gymDays('gymU', k).includes(d)) } : wd ? { days: wd } : {}),
    ...(since ? { since } : {}), ...(until ? { until } : {}),
    ...(study ? { study: true } : {}), ...(gym ? { gym: true } : {}), ...(fast ? { fast: true } : {}),
  }));
}

/* ---------- Hijri date and Ramadan ---------- */

let hijriFormat;
function hijriParts(k) {
  if (hijriFormat === undefined) {
    hijriFormat = null;
    for (const cal of ['islamic-umalqura', 'islamic-civil', 'islamic']) {
      try {
        const f = new Intl.DateTimeFormat(`de-AT-u-ca-${cal}`, { day: 'numeric', month: 'numeric', year: 'numeric' });
        if (f.resolvedOptions().calendar === cal) { hijriFormat = f; break; }
      } catch { /* not supported */ }
    }
  }
  if (!hijriFormat) return null;
  const parts = Object.fromEntries(hijriFormat.formatToParts(parseKey(k)).filter((x) => x.type !== 'literal').map((x) => [x.type, parseInt(x.value, 10)]));
  return parts.month ? parts : null;
}
const HIJRI_MONTHS = ['Muharram', 'Safar', 'Rabiʿ I', 'Rabiʿ II', 'Jumada I', 'Jumada II', 'Rajab', 'Schaʿban', 'Ramadan', 'Schawwal', 'Dhu l-Qaʿda', 'Dhu l-Hijja'];
/** "29. Jumada I 1448" or '' if the phone has no Hijri calendar. */
export function hijriText(k) {
  const p = hijriParts(k);
  return p ? `${p.day}. ${HIJRI_MONTHS[p.month - 1]} ${p.year}` : '';
}
export function isRamadan(k) {
  if (plan.ramadan === 'off') return false;
  if (plan.ramadan === 'on') return true;
  const p = hijriParts(k);
  return Boolean(p && p.month === 9);
}

export function lifeMeta() { return life; }
export function allDays() { return days; }

/** Call fn() whenever something changes (returns a function to stop). */
export function onLifeChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() { for (const fn of listeners) { try { fn(); } catch (error) { console.error(error); } } }

export async function saveLife(patch = {}) {
  life = { ...life, ...patch, updatedAt: nowIso() };
  await db.setMeta('life', life);
}

async function saveDay(k) {
  const record = days[k];
  record.updatedAt = nowIso();
  await db.put('days', record);
  if (k < life.startDate) await saveLife({ startDate: k });
  const { s } = streak();
  if (s > (life.best || 0)) await saveLife({ best: s });
}

/** Put a day from an import file in place (only called by backup.js). */
export function setDayFromImport(record) { days[record.date] = record; }

export const peek = (k) => days[k] || { date: k, done: [], study: [] };
const rec = (k) => days[k] || (days[k] = { date: k, done: [], study: [] });

/* ---------- Tasks of a day ---------- */

export const activeTasks = (k) => taskList.filter((t) => {
  if (t.since && t.since > k) return false;
  if (t.until && k >= t.until) return false;
  const wd = weekday(k);
  if (t.gym) return gymDays(t.id, k).includes(wd);
  if (t.restDays) return !gymDays('gymO', k).includes(wd) && !gymDays('gymU', k).includes(wd);
  if (t.fast) return isRamadan(k);
  const dd = taskDays(t, k);
  return !dd || dd.includes(wd);
});

/** The weekdays of a task on day k (null = every day): your choice from a day on, else the task's own. */
export function taskDays(t, k) {
  const list = ((plan.taskDays || {})[t.id] || []).filter((x) => x.from <= k).sort((a, b) => (a.from < b.from ? -1 : 1));
  return list.length ? list[list.length - 1].days : (t.days || null);
}
/** Choose the weekdays of a task from today on (null or all 7 = every day). */
export async function setTaskDays(id, dayList) {
  const k = todayKey();
  const all = { ...(plan.taskDays || {}) };
  all[id] = [...(all[id] || []).filter((x) => x.from !== k), { from: k, days: dayList && dayList.length < 7 ? [...dayList].sort() : null }];
  await savePlan({ taskDays: all });
}

/* ---------- Sleep: when you fell asleep and woke up (stored on the morning's day) ---------- */
export const sleepOf = (k) => (days[k] && days[k].sleep) || null;
export async function setSleep(k, bed, wake) {
  rec(k).sleep = { bed, wake };
  await saveDay(k);
  changed();
}
/** Minutes asleep: from "23:40" to "06:50" = 430. */
export function sleepMin(sl) {
  if (!sl || !sl.bed || !sl.wake) return 0;
  let m = toMin(sl.wake) - toMin(sl.bed);
  if (m <= 0) m += 1440;
  return m;
}

/** Study minutes of a day (old Life Reset focus blocks count 50 minutes). */
export function studyMin(k) {
  const r = days[k];
  if (!r) return 0;
  let m = (r.blocks || 0) * 50;
  for (const x of r.study || []) if (x.ok) m += x.min || 0;
  return m;
}
export const studyXp = (k) => Math.round(studyMin(k) / 2);

export function subjMin(name) {
  const n = String(name || '').toLowerCase().trim();
  let m = 0;
  for (const k in days) for (const x of days[k].study || []) if (x.ok && (x.sub || '').toLowerCase().trim() === n) m += x.min || 0;
  return m;
}

/** The subjects used most recently (and of the exams), newest first. */
export function recentSubjects() {
  const seen = new Map();
  for (const e of life.exams || []) if (e.subject) seen.set(e.subject.toLowerCase(), e.subject);
  for (const k of Object.keys(days).sort().reverse()) {
    for (const x of (days[k].study || []).slice().reverse()) {
      const n = (x.sub || '').trim();
      if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
    }
  }
  return [...seen.values()].slice(0, 8);
}

/** 'full' (strong day), 'min' (safety net done), 'open' (today, not yet), 'miss', 'none' (before the start). */
export function status(k) {
  const tasks = activeTasks(k);
  const done = new Set(peek(k).done);
  const mins = tasks.filter((r) => r.kind === 'min');
  const cores = tasks.filter((r) => r.kind === 'core');
  const minOk = mins.length > 0 && mins.every((r) => done.has(r.id));
  const rate = cores.length ? cores.filter((r) => done.has(r.id)).length / cores.length : 1;
  if (minOk && rate >= 0.8) return 'full';
  if (minOk) return 'min';
  if (k >= todayKey()) return 'open';
  if (k < life.startDate) return 'none';
  return 'miss';
}

export function dayXp(k) {
  const done = new Set(peek(k).done);
  let x = 0;
  for (const t of taskList) if (done.has(t.id)) x += XP[t.kind] || 10;
  x += studyXp(k);
  if (status(k) === 'full') x += XP_FULL;
  return x;
}

export function totalXp() { let x = 0; for (const k in days) x += dayXp(k); return x; }

export function levelInfo(xp) {
  let lvl = 1; let need = 100; let acc = 0;
  while (xp >= acc + need) { acc += need; lvl++; need = 100 + (lvl - 1) * 40; }
  return { lvl, into: xp - acc, need };
}

export function rankOf(l) { let n = RANKS[0][1]; for (const [a, b] of RANKS) if (l >= a) n = b; return n; }

/** The streak: one missed day does not end it, two in a row do. */
export function streak() {
  const t = todayKey();
  const st = status(t);
  let s = (st === 'full' || st === 'min') ? 1 : 0;
  let miss = 0;
  let k = addDays(t, -1);
  while (k >= life.startDate) {
    const x = status(k);
    if (x === 'full' || x === 'min') { s++; miss = 0; } else if (++miss >= 2) break;
    k = addDays(k, -1);
  }
  return { s, atRisk: status(addDays(t, -1)) === 'miss' && !(st === 'full' || st === 'min') };
}

export function allTimeStats() {
  let smin = 0; let full = 0; let mins = 0; let checks = 0; let pray5 = 0; let gym = 0; let sets = 0; let wake = 0;
  for (const k in days) {
    const d = days[k].done || [];
    smin += studyMin(k); checks += d.length; sets += days[k].sets || 0;
    if (d.includes('aufstehen')) wake++;
    const s = status(k);
    if (s === 'full') full++;
    if (s === 'min') mins++;
    if (PRAYERS.every(([id]) => d.includes(id))) pray5++;
    if (d.includes('gymO') || d.includes('gymU')) gym++;
  }
  return { smin, full, mins, checks, pray5, gym, sets, wake };
}

function attrLevel(xp) {
  let l = 1; let need = 60; let acc = 0;
  while (xp >= acc + need) { acc += need; l++; need = 60 + (l - 1) * 30; }
  return { lvl: l, into: xp - acc, need };
}

/** XP and level of each attribute. Every hard set of a finished workout adds 1 to STR. */
export function attrStats() {
  const xp = { int: 0, str: 0, vit: 0, cha: 0, wil: 0, sel: 0 };
  for (const k in days) {
    const d = days[k];
    for (const id of d.done || []) { const t = taskMap[id]; if (t) xp[t.attr] += XP[t.kind] || 10; }
    xp.int += studyXp(k);
    xp.str += d.sets || 0;
  }
  const out = {};
  for (const a of ATTRS) out[a.id] = { xp: xp[a.id], ...attrLevel(xp[a.id]) };
  return out;
}

/* ---------- Prayer times ---------- */

const prayCache = {};
export function prayTimes(k) {
  if (!prayCache[k]) {
    const [y, m, d] = k.split('-').map(Number);
    const c = config();
    const t = prayerTimes(y, m, d, c.city.lat, c.city.lng, c.asrFactor);
    for (const [id] of PRAYERS) t[id] += Number(c.offsets[id]) || 0;      // your mosque's minutes
    prayCache[k] = t;
  }
  return prayCache[k];
}
/** The direction of the Kaaba from the plan's place, in degrees from north. */
export function qiblaBearing() {
  const { lat, lng } = config().city;
  const r = Math.PI / 180; const kLat = 21.4225 * r; const kLng = 39.8262 * r;
  const p = lat * r; const dl = kLng - lng * r;
  const deg = Math.atan2(Math.sin(dl), Math.cos(p) * Math.tan(kLat) - Math.sin(p) * Math.cos(dl)) / r;
  return (deg + 360) % 360;
}
export function prayWindows(k) {
  const p = prayTimes(k);
  return { fajr: [p.fajr, p.sunrise], dhuhr: [p.dhuhr, p.asr], asr: [p.asr, p.maghrib], maghrib: [p.maghrib, p.isha], isha: [p.isha, p.fajr + 1440] };
}
export function taskTime(task, k) {
  if (task.time) return config()[task.time];
  if (task.prayer) return fmtMin(prayTimes(k)[task.prayer]);
  return '';
}

/* ---------- Changes ---------- */

/** Tick or untick a task. Returns { before, after, gained } for the effects. */
export async function toggle(k, task, on) {
  const before = status(k);
  const xb = dayXp(k);
  const r = rec(k);
  const s = new Set(r.done);
  if (on) s.add(task.id); else s.delete(task.id);
  r.done = [...s];
  await saveDay(k);
  changed();
  return { before, after: status(k), gained: dayXp(k) - xb };
}

/** Change the study entries of a day with fn(record). "Lernen" is ticked while anything counts. */
export async function changeStudy(k, fn) {
  const before = status(k);
  const xb = dayXp(k);
  const r = rec(k);
  r.study = r.study || [];
  fn(r);
  r.study.sort((a, b) => toMin(a.at) - toMin(b.at));
  const has = r.study.some((x) => x.ok) || (r.blocks || 0) > 0;
  const s = new Set(r.done);
  if (has) s.add('lernen'); else s.delete('lernen');
  r.done = [...s];
  await saveDay(k);
  changed();
  return { before, after: status(k), gained: dayXp(k) - xb };
}

/**
 * A workout was finished: tick the gym task of that day (the one the plan has
 * for that weekday; on other days the one that matches what was trained) and
 * count its hard sets for STR. Returns the task that was ticked, or null.
 */
export async function markGym(workout, legShare) {
  if (!workout || !workout.finishedAt || !life) return null;
  const k = dayKeyAt(Date.parse(workout.startedAt));
  const planned = activeTasks(k).find((t) => t.gym);
  const task = planned || taskMap[legShare > 0.5 ? 'gymU' : 'gymO'];
  const r = rec(k);
  const hard = workout.exercises.reduce((n, e) => n + e.sets.filter((set) => set.type === 'work' || set.type === 'drop' || set.type === 'restpause').length, 0);
  r.workouts = r.workouts || [];
  if (!r.workouts.includes(workout.id)) { r.workouts.push(workout.id); r.sets = (r.sets || 0) + hard; }
  const s = new Set(r.done);
  s.add(task.id);
  r.done = [...s];
  await saveDay(k);
  changed();
  return task;
}

/* ---------- Exams ---------- */

export async function addExam(subject, date, targetHours = 0) {
  await saveLife({ exams: [...(life.exams || []), { id: uuid(), subject, date, ...(targetHours > 0 ? { targetHours } : {}) }] });
  changed();
}
/** The Quran page you are at (1 … 604). */
export async function setQuranPage(page) {
  await saveLife({ quran: { page: Math.max(0, Math.min(604, Math.round(page))), updatedAt: nowIso() } });
  changed();
}
export async function removeExam(id) {
  await saveLife({ exams: (life.exams || []).filter((e) => e.id !== id) });
  changed();
}

/* ---------- Achievements ---------- */

export function badges() {
  const A = allTimeStats();
  const best = Math.max(life.best || 0, streak().s);
  const L = levelInfo(totalXp()).lvl;
  return [
    ['bolt', 'Boot', 'Ersten Task abgehakt', A.checks >= 1, 'var(--cyan)'],
    ['star', 'Online', 'Erster starker Tag', A.full >= 1, 'var(--green)'],
    ['flame', 'Hitze', '3 Tage Serie', best >= 3, 'var(--pink)'],
    ['flame', 'Overdrive', '7 Tage Serie', best >= 7, 'var(--pink)'],
    ['flame', 'Unaufhaltsam', '14 Tage Serie', best >= 14, 'var(--red)'],
    ['crown', 'Legende', '30 Tage Serie', best >= 30, 'var(--yellow)'],
    ['book', 'Fokus', '10 Stunden gelernt', A.smin >= 600, 'var(--violet)'],
    ['book', 'Deep Work', '50 Stunden gelernt', A.smin >= 3000, 'var(--violet)'],
    ['moon', 'Fünf von Fünf', 'Alle 5 Gebete an einem Tag', A.pray5 >= 1, 'var(--soul)'],
    ['moon', 'Ruhe', '7 Tage alle Gebete', A.pray5 >= 7, 'var(--soul)'],
    ['iron', 'Erster Satz', 'Erstes Training beendet', A.gym >= 1, 'var(--red)'],
    ['iron', 'Eisen', '10 Trainings', A.gym >= 10, 'var(--red)'],
    ['iron', 'Stahl', '50 Trainings', A.gym >= 50, 'var(--red)'],
    ['iron', 'Titan', '100 Trainings', A.gym >= 100, 'var(--red)'],
    ['bolt', 'Tausend', '1000 harte Sätze', A.sets >= 1000, 'var(--accent)'],
    ['star', 'Frühschicht', '30 Mal pünktlich aufgestanden', A.wake >= 30, 'var(--yellow)'],
    ['book', 'Khatm', 'Den Quran einmal durchgelesen', Boolean(life.quran && life.quran.page >= 604), 'var(--soul)'],
    ['chip', 'Netrunner', 'Level 8 erreicht', L >= 8, 'var(--cyan)'],
    ['chip', 'Ghost', 'Level 12 erreicht', L >= 12, 'var(--violet)'],
  ];
}

/** Achievements earned since the last call (the first call only remembers them). */
export async function newBadges() {
  const earned = badges().filter((x) => x[3]);
  if (!Array.isArray(life.badgesSeen)) { await saveLife({ badgesSeen: earned.map((x) => x[1]) }); return []; }
  const fresh = earned.filter((x) => !life.badgesSeen.includes(x[1]));
  if (fresh.length) await saveLife({ badgesSeen: [...life.badgesSeen, ...fresh.map((x) => x[1])] });
  return fresh;
}
