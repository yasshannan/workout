// screens/plan.js — change the plan of the "Heute" part yourself: times, gym
// days, the place for the prayer times (and the Qibla), Ramadan, and the tasks
// (rename, hide, add your own). Every change counts from today on: past days
// keep their result.

import { h, fill, openSheet, confirmSheet, uuid } from '../util.js';
import * as L from '../life/core.js';
import { SECTIONS, ATTRS, PRAYERS, KIND } from '../life/plan.js';
import { chipGroup, toggle, settingRow } from '../components.js';
import { lrToast } from '../life/fx.js';

const WD = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
let root = null;

export async function render(container) {
  root = container;
  paint();
  const stop = L.onLifeChange(paint);
  return () => { stop(); root = null; };
}

function paint() {
  if (!root) return;
  const scroll = window.scrollY;
  fill(root, h('div', { class: 'life' },
    h('div', { class: 'topbar' }, h('a', { class: 'btn ghost', href: '#/profile' }, '‹ Profil')),
    h('h1', {}, 'Plan'),
    h('p', { class: 'muted small' }, 'Änderungen gelten ab heute. Vergangene Tage behalten ihr Ergebnis.'),
    timesCard(), gymCard(), prayerCard(), tasksCard()));
  window.scrollTo(0, scroll);
}

/* ---------- Times ---------- */

function timesCard() {
  const c = L.config();
  const field = (key, label) => {
    const input = h('input', { type: 'time', value: c[key], 'aria-label': label });
    input.addEventListener('change', () => { if (input.value) L.savePlan({ times: { ...(L.lifePlan().times || {}), [key]: input.value } }); });
    return h('label', { class: 'field' }, h('span', {}, label), input);
  };
  return h('section', { class: 'card' },
    h('h2', { class: 'lr-h' }, 'Zeiten'),
    field('wake', 'Aufstehen'), field('phone', 'Handy weg'), field('bed', 'Schlafen'));
}

/* ---------- Gym days ---------- */

function gymCard() {
  const k = L.todayKey();
  const up = L.gymDays('gymO', k); const lo = L.gymDays('gymU', k);
  const rows = WD.map(([d, name]) => {
    const now = up.includes(d) ? 'gymO' : lo.includes(d) ? 'gymU' : 'frei';
    const group = chipGroup({
      options: [{ id: 'gymO', label: 'Oberkörper' }, { id: 'gymU', label: 'Beine' }, { id: 'frei', label: 'Frei' }],
      selected: new Set([now]), required: true, fill: true, small: true,
      onChange: (sel) => setGymDay(d, [...sel][0]),
    });
    return h('div', { class: 'plan-day' }, h('span', { class: 'plan-day-name' }, name), group);
  });
  return h('section', { class: 'card' },
    h('h2', { class: 'lr-h' }, 'Gym-Tage'),
    h('p', { class: 'muted small' }, '„Gym“ hakt sich von selbst ab, wenn du ein Training beendest. An freien Tagen steht „Spaziergang“ im Plan.'),
    rows);
}

async function setGymDay(day, what) {
  const k = L.todayKey();
  const next = { gymO: L.gymDays('gymO', k).filter((d) => d !== day), gymU: L.gymDays('gymU', k).filter((d) => d !== day) };
  if (what !== 'frei') next[what] = [...next[what], day].sort();
  const gym = (L.lifePlan().gym || []).filter((g) => g.from !== k);
  await L.savePlan({ gym: [...gym, { from: k, ...next }] });
  lrToast('Gym-Tage gespeichert (ab heute)');
}

/* ---------- Prayers, place, Qibla, Ramadan ---------- */

function prayerCard() {
  const c = L.config(); const plan = L.lifePlan();
  const name = h('input', { type: 'text', value: c.city.name, maxlength: 40, 'aria-label': 'Ort' });
  name.addEventListener('change', () => { const v = name.value.trim(); if (v) L.savePlan({ city: { ...c.city, name: v } }); });
  const gps = h('button', { class: 'btn secondary block', type: 'button', onclick: () => locate(name.value.trim()) }, 'Standort per GPS übernehmen');
  const asr = chipGroup({
    options: [{ id: '2', label: 'Hanafi' }, { id: '1', label: 'Standard' }],
    selected: new Set([String(c.asrFactor)]), required: true, fill: true,
    onChange: (sel) => L.savePlan({ asrFactor: Number([...sel][0]) }),
  });
  const ramadan = chipGroup({
    options: [{ id: 'auto', label: 'Automatisch' }, { id: 'on', label: 'An' }, { id: 'off', label: 'Aus' }],
    selected: new Set([plan.ramadan || 'auto']), required: true, fill: true,
    onChange: (sel) => L.savePlan({ ramadan: [...sel][0] }),
  });
  const pt = L.prayTimes(L.todayKey());
  const offsets = PRAYERS.map(([id, label]) => {
    const value = Number(c.offsets[id]) || 0;
    const change = (d) => L.savePlan({ offsets: { ...c.offsets, [id]: Math.max(-30, Math.min(30, value + d)) } });
    return h('div', { class: 'plan-offset' },
      h('span', { class: 'plan-day-name' }, label),
      h('span', { class: 'mono' }, L.fmtMin(pt[id])),
      h('button', { class: 'btn secondary small', type: 'button', 'aria-label': `${label} eine Minute früher`, onclick: () => change(-1) }, '−1'),
      h('span', { class: 'mono plan-offset-val' }, value === 0 ? '±0' : value > 0 ? `+${value}` : `${value}`),
      h('button', { class: 'btn secondary small', type: 'button', 'aria-label': `${label} eine Minute später`, onclick: () => change(1) }, '+1'));
  });
  const hijri = L.hijriText(L.todayKey());
  return h('section', { class: 'card' },
    h('h2', { class: 'lr-h sel' }, 'Gebete'),
    h('label', { class: 'field' }, h('span', {}, 'Ort'), name),
    h('div', { class: 'mono small muted' }, `${c.city.lat.toFixed(4)}° N · ${c.city.lng.toFixed(4)}° O`),
    h('div', { style: 'height:8px' }), gps,
    h('div', { class: 'field' }, h('span', {}, 'Asr'), asr),
    h('div', { class: 'lr-fl' }, 'Minuten anpassen (wie deine Moschee)'), offsets,
    h('div', { style: 'height:10px' }),
    h('button', { class: 'btn secondary block', type: 'button', onclick: openQibla }, `Qibla-Richtung · ${Math.round(L.qiblaBearing())}°`),
    h('div', { class: 'field' }, h('span', {}, 'Ramadan-Modus'), ramadan,
      h('p', { class: 'small muted' }, `Automatisch: im Monat Ramadan des islamischen Kalenders${hijri ? ` (heute: ${hijri})` : ''}. Dann zeigt „Heute“ Suhur und Iftar, und „Fasten“ kommt als Bonus dazu.`)));
}

function locate(name) {
  if (!navigator.geolocation) { lrToast('Dieses Gerät kann den Standort nicht bestimmen'); return; }
  lrToast('Standort wird bestimmt …');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = Math.round(pos.coords.latitude * 10000) / 10000; const lng = Math.round(pos.coords.longitude * 10000) / 10000;
      await L.savePlan({ city: { name: name || 'Mein Ort', lat, lng } });
      lrToast('Standort übernommen: Gebetszeiten neu berechnet', 'var(--ok)');
    },
    () => lrToast('Standort nicht erlaubt oder nicht gefunden'),
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
}

/** The Qibla: an arrow that turns with the iPhone's compass (or the bearing, if there is none). */
export function openQibla() {
  const bearing = L.qiblaBearing();
  const dirs = ['Norden', 'Nordost', 'Osten', 'Südost', 'Süden', 'Südwest', 'Westen', 'Nordwest'];
  const word = dirs[Math.round(bearing / 45) % 8];
  let stop = () => {};
  openSheet((close) => {
    const dial = h('div', { class: 'qibla-dial' });
    dial.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">
      <g class="qibla-rose"><circle cx="100" cy="100" r="92" class="qr-ring"/>
      ${Array.from({ length: 72 }, (_, i) => `<line x1="100" y1="${i % 18 === 0 ? 10 : i % 2 ? 14 : 12}" x2="100" y2="20" transform="rotate(${i * 5} 100 100)" class="qr-tick"/>`).join('')}
      <text x="100" y="36" text-anchor="middle" class="qr-n">N</text>
      <g class="qibla-arrow" transform="rotate(${bearing.toFixed(1)} 100 100)"><path d="M100 28 L110 100 L100 92 L90 100 Z" class="qr-arrow"/><circle cx="100" cy="24" r="5" class="qr-kaaba"/></g></g>
      <circle cx="100" cy="100" r="4" class="qr-center"/></svg>`;
    const rose = dial.querySelector('.qibla-rose');
    const status = h('p', { class: 'small muted center' }, 'Halte das iPhone flach. Ohne Kompass: Norden ist oben.');
    const start = async () => {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          const answer = await DeviceOrientationEvent.requestPermission();
          if (answer !== 'granted') { status.textContent = 'Kompass nicht erlaubt. Norden ist oben.'; return; }
        }
        const onTurn = (e) => {
          const heading = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : (e.absolute && e.alpha !== null ? 360 - e.alpha : null);
          if (heading === null) return;
          rose.setAttribute('transform', `rotate(${(-heading).toFixed(1)} 100 100)`);
          const diff = ((bearing - heading + 540) % 360) - 180;
          status.textContent = Math.abs(diff) < 5 ? 'Richtung Kaaba ✓' : `Dreh dich ${Math.round(Math.abs(diff))}° nach ${diff > 0 ? 'rechts' : 'links'}`;
        };
        window.addEventListener('deviceorientation', onTurn);
        stop = () => window.removeEventListener('deviceorientation', onTurn);
        status.textContent = 'Kompass läuft …';
      } catch { status.textContent = 'Kein Kompass verfügbar. Norden ist oben.'; }
    };
    return [
      h('h3', {}, 'Qibla'),
      h('p', { class: 'mono center' }, `${Math.round(bearing)}° · ${word} · ab ${L.config().city.name}`),
      dial, status,
      h('button', { class: 'btn block', type: 'button', onclick: start }, 'Kompass starten'),
      h('button', { class: 'btn block secondary', type: 'button', style: 'margin-top:8px', onclick: () => { stop(); close(); } }, 'Schließen'),
    ];
  });
}

/* ---------- Tasks ---------- */

function tasksCard() {
  const k = L.todayKey(); const plan = L.lifePlan();
  const list = [];
  for (const [sec, label] of SECTIONS) {
    const items = L.allTasks().filter((t) => t.sec === sec && !t.fast && !(t.custom && t.until));
    if (!items.length) continue;
    list.push(h('div', { class: 'lr-sec' }, h('span', {}, label), h('i', {})));
    for (const t of items) {
      const shown = !t.until || t.until > k;
      const custom = (plan.custom || []).some((c) => c.id === t.id);
      list.push(h('div', { class: 'plan-task' },
        h('button', { class: 'plan-task-name', type: 'button', onclick: () => rename(t) },
          h('span', {}, t.text), h('span', { class: 'mono small muted' }, `${KIND[t.kind]}${custom ? ' · eigene' : ''}${t.gym ? ' · automatisch' : ''}${daysFree(t) && L.taskDays(t, k) ? ` · ${dayNames(L.taskDays(t, k))}` : ''} ✎`)),
        custom
          ? h('button', { class: 'btn ghost small', type: 'button', 'aria-label': `${t.text} löschen`, onclick: () => removeCustom(t) }, 'Löschen')
          : toggle(shown, (on) => setShown(t, on), `${t.text} im Plan`)));
    }
  }
  return h('section', { class: 'card' },
    h('h2', { class: 'lr-h' }, 'Aufgaben'),
    h('p', { class: 'muted small' }, 'Tippe auf eine Aufgabe: Name und Tage ändern. Ausgeschaltete Aufgaben verschwinden ab heute.'),
    list,
    h('button', { class: 'btn block', type: 'button', style: 'margin-top:12px', onclick: addTask }, '+ Eigene Aufgabe'));
}

async function setShown(task, on) {
  const hidden = { ...(L.lifePlan().hidden || {}) };
  if (on) delete hidden[task.id]; else hidden[task.id] = L.todayKey();
  await L.savePlan({ hidden });
}

/** Can you choose the weekdays of this task? (Not for gym, walks, prayers and fasting: they follow their own rule.) */
const daysFree = (t) => !t.gym && !t.restDays && !t.prayer && !t.fast;
const dayNames = (list) => WD.filter(([d]) => list.includes(d)).map(([, n]) => n).join(', ');

function rename(task) {
  openSheet((close) => {
    const input = h('input', { type: 'text', value: task.text, maxlength: 40, 'aria-label': 'Name der Aufgabe' });
    const before = L.taskDays(task, L.todayKey()) || WD.map(([d]) => d);
    const days = new Set(before.map(String));
    return [
      h('h3', {}, 'Aufgabe bearbeiten'),
      input,
      daysFree(task) ? h('div', {},
        h('div', { class: 'lr-fl' }, 'An diesen Tagen (ab heute)'),
        chipGroup({ options: WD.map(([d, n]) => ({ id: String(d), label: n })), selected: days, multi: true, fill: true, small: true })) : null,
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', { class: 'btn secondary', type: 'button', onclick: close }, 'Abbrechen'),
        h('button', { class: 'btn', type: 'button', onclick: async () => {
          const text = input.value.trim();
          if (daysFree(task) && days.size === 0) { lrToast('Mindestens einen Tag wählen'); return; }
          close();
          if (text && text !== task.text) {
            const custom = L.lifePlan().custom || [];
            if (custom.some((c) => c.id === task.id)) await L.savePlan({ custom: custom.map((c) => (c.id === task.id ? { ...c, text } : c)) });
            else await L.savePlan({ renamed: { ...(L.lifePlan().renamed || {}), [task.id]: text } });
          }
          const chosen = [...days].map(Number).sort();
          if (daysFree(task) && chosen.join() !== [...before].sort().join()) {
            await L.setTaskDays(task.id, chosen);
            lrToast(chosen.length === 7 ? `${text || task.text}: jeden Tag` : `${text || task.text}: ${dayNames(chosen)} (ab heute)`, 'var(--ok)');
          }
        } }, 'Speichern')),
    ];
  });
}

async function removeCustom(task) {
  if (!await confirmSheet(`„${task.text}“ ab heute aus dem Plan nehmen? Vergangene Tage behalten sie.`, 'Löschen', { danger: true })) return;
  await L.savePlan({ hidden: { ...(L.lifePlan().hidden || {}), [task.id]: L.todayKey() } });
}

function addTask() {
  openSheet((close) => {
    const text = h('input', { type: 'text', placeholder: 'z. B. Wasser trinken, Vokabeln', maxlength: 40, 'aria-label': 'Name der Aufgabe' });
    const sec = new Set(['tag']); const kind = new Set(['core']); const attr = new Set(['wil']); const days = new Set(WD.map(([d]) => String(d)));
    return [
      h('h3', {}, 'Eigene Aufgabe'), text,
      h('div', { class: 'lr-fl' }, 'Wann'), chipGroup({ options: SECTIONS.map(([id, label]) => ({ id, label })), selected: sec, required: true, fill: true }),
      h('div', { class: 'lr-fl' }, 'Art'), chipGroup({ options: [{ id: 'core', label: 'Pflicht' }, { id: 'min', label: 'MIN' }, { id: 'bonus', label: 'Bonus' }], selected: kind, required: true, fill: true }),
      h('p', { class: 'small muted' }, 'MIN: zählt fürs Minimum (Serie). Bonus: gibt nur XP, zählt nie als verpasst.'),
      h('div', { class: 'lr-fl' }, 'Attribut'), chipGroup({ options: ATTRS.map((a) => ({ id: a.id, label: a.short })), selected: attr, required: true, fill: true, small: true }),
      h('div', { class: 'lr-fl' }, 'Tage'), chipGroup({ options: WD.map(([d, n]) => ({ id: String(d), label: n })), selected: days, multi: true, fill: true, small: true }),
      h('div', { style: 'height:12px' }),
      h('button', { class: 'btn block big', type: 'button', onclick: async () => {
        const name = text.value.trim();
        if (!name) { lrToast('Zuerst einen Namen eingeben'); return; }
        if (days.size === 0) { lrToast('Mindestens einen Tag wählen'); return; }
        close();
        const task = { id: `own-${uuid().slice(0, 8)}`, text: name, kind: [...kind][0], sec: [...sec][0], attr: [...attr][0], since: L.todayKey(), custom: true,
          ...(days.size < 7 ? { days: [...days].map(Number).sort() } : {}) };
        await L.savePlan({ custom: [...(L.lifePlan().custom || []), task] });
        lrToast(`Neu im Plan: ${name}`, 'var(--ok)');
      } }, 'Hinzufügen'),
    ];
  });
}
