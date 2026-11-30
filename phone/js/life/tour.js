// life/tour.js — the first start: five short steps that show where things are.
// Shown once (meta 'tourDone'), after the boot text. Not in the tests (lr.boot = 'off').

import { h } from '../util.js';
import * as db from '../db.js';

const STEPS = [
  { tabs: [], title: 'Willkommen', text: 'Life Reset hilft dir bei deinem Tag, beim Training und beim Lernen. Alle Daten bleiben auf diesem iPhone.' },
  { tabs: ['today'], title: 'Heute', text: 'Deine Missionen für heute. Tippe eine Aufgabe an, wenn sie erledigt ist. Schaffst du das Minimum, hält deine Serie.' },
  { tabs: ['home'], title: 'Training', text: 'Starte ein Training, am besten mit einer Vorlage. Die App merkt sich deine Gewichte, zählt die Pause und zeigt Rekorde.' },
  { tabs: ['focus'], title: 'Fokus', text: 'Die Stoppuhr fürs Lernen. Nach 50 Minuten schlägt sie eine Pause vor.' },
  { tabs: ['data', 'profile'], title: 'Daten und Profil', text: 'Diagramme, Upgrades und dein Plan. Wichtig: etwa alle 4 Wochen exportieren, dann ist alles gesichert.' },
];

let open = false;

/** Start the tour if it was never shown. */
export async function maybeTour() {
  try { if (localStorage.getItem('lr.boot') === 'off' || localStorage.getItem('lr.safe') === '1') return false; } catch { return false; }
  if (open || await db.getMeta('tourDone', false)) return false;
  showTour();
  return true;
}

/** Show the tour (also from Settings: "Einführung noch einmal"). */
export function showTour() {
  if (open) return;
  open = true;
  let i = 0;
  const title = h('div', { class: 'lr-tour-t', id: 'lr-tour-title' });
  const text = h('p', { class: 'lr-tour-p' });
  const dots = h('div', { class: 'lr-tour-dots', 'aria-hidden': 'true' }, STEPS.map(() => h('i', {})));
  const step = h('div', { class: 'lr-tour-n mono' });
  const next = h('button', { class: 'btn', type: 'button', onclick: () => { if (i < STEPS.length - 1) { i++; paint(); } else close(); } });
  const skip = h('button', { class: 'btn ghost', type: 'button', onclick: close }, 'Überspringen');
  const card = h('div', { class: 'lr-tour-card' }, step, title, text, dots, h('div', { class: 'lr-tour-btns' }, skip, next));
  const box = h('div', { class: 'lr-tour', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lr-tour-title' }, card);
  const tabbar = document.getElementById('tabbar');

  function paint() {
    const s = STEPS[i];
    step.textContent = `${String(i + 1).padStart(2, '0')} / ${String(STEPS.length).padStart(2, '0')}`;
    title.textContent = s.title; text.textContent = s.text;
    next.textContent = i === STEPS.length - 1 ? 'Los geht’s' : 'Weiter';
    [...dots.children].forEach((d, n) => d.classList.toggle('on', n === i));
    if (tabbar) tabbar.querySelectorAll('a').forEach((a) => a.classList.toggle('tour-hi', s.tabs.includes(a.dataset.tab)));
    box.classList.toggle('low', s.tabs.length > 0);
    next.focus({ preventScroll: true });
  }
  async function close() {
    open = false;
    document.body.classList.remove('touring');
    const screen = document.getElementById('screen'); if (screen) screen.inert = false;
    if (tabbar) tabbar.querySelectorAll('a.tour-hi').forEach((a) => a.classList.remove('tour-hi'));
    box.remove();
    await db.setMeta('tourDone', true);
  }
  document.body.classList.add('touring');
  const screen = document.getElementById('screen'); if (screen) screen.inert = true;   // the page behind cannot be tapped
  document.body.append(box);
  paint();
}
