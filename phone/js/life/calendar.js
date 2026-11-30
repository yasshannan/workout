// life/calendar.js — reminders through the iPhone's own calendar. A web app
// cannot send notifications without a server, but the calendar can: the app
// writes a calendar file (.ics) with the prayer times, the exams and the gym
// days, each with a reminder; you add it to the calendar once.

import { h, openSheet } from '../util.js';
import * as L from './core.js';
import { PRAYERS } from './plan.js';
import { deliverFile } from '../backup.js';
import { lrToast } from './fx.js';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (k, minutes) => {
  const d = L.parseKey(k);
  d.setMinutes(minutes);                         // minutes after midnight of day k (also > 1440)
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
};
const esc = (text) => String(text).replace(/[\\,;]/g, (c) => `\\${c}`);

function event(uid, start, end, title, alarmMin, allDay = false) {
  return ['BEGIN:VEVENT', `UID:${uid}@life-reset`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`, allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`,
    `SUMMARY:${esc(title)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER:-PT${alarmMin}M`, 'END:VALARM', 'END:VEVENT'];
}

/** The calendar file: prayers of the next days, exams, gym days of the next weeks. */
export function buildCalendar({ prayers = true, prayerDays = 30, exams = true, gym = true, gymTime = '17:00' } = {}) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Life Reset//Heute//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Life Reset'];
  const today = L.todayKey();
  if (prayers) {
    for (let i = 0; i < prayerDays; i++) {
      const k = L.addDays(today, i); const t = L.prayTimes(k); const friday = L.weekday(k) === 5;
      for (const [id, name] of PRAYERS) {
        const title = friday && id === 'dhuhr' ? 'Jumuʿa (Freitagsgebet)' : name;
        lines.push(...event(`${id}-${k}`, stamp(k, t[id]), stamp(k, t[id] + 15), title, 0));
      }
    }
  }
  if (exams) {
    for (const e of L.lifeMeta().exams || []) {
      if (e.date < today) continue;
      lines.push(...event(`exam-${e.id}`, e.date.replace(/-/g, ''), L.addDays(e.date, 1).replace(/-/g, ''), `Prüfung: ${e.subject}`, 24 * 60, true));
    }
  }
  if (gym) {
    const [hh, mm] = gymTime.split(':').map(Number);
    for (let i = 0; i < 28; i++) {
      const k = L.addDays(today, i);
      const task = L.activeTasks(k).find((t) => t.gym);
      if (task) lines.push(...event(`gym-${k}`, stamp(k, hh * 60 + mm), stamp(k, hh * 60 + mm + 75), task.text, 30));
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/** The sheet in Profil: choose what goes into the calendar, then share the file. */
export function openReminders() {
  openSheet((close) => {
    const pick = { prayers: true, exams: true, gym: true };
    const box = (key, label) => {
      const input = h('input', { type: 'checkbox', checked: true, onchange: () => { pick[key] = input.checked; } });
      return h('label', { class: 'cal-pick' }, input, h('span', {}, label));
    };
    const time = h('input', { type: 'time', value: '17:00', 'aria-label': 'Uhrzeit fürs Gym' });
    return [
      h('h3', {}, 'Erinnerungen im Kalender'),
      h('p', { class: 'small muted' }, 'Die App erstellt eine Kalender-Datei. Öffne sie und tippe auf „Alle hinzufügen“: Dann erinnert dich dein iPhone, auch wenn die App zu ist.'),
      box('prayers', 'Gebetszeiten der nächsten 30 Tage'),
      box('exams', 'Prüfungen (Erinnerung am Tag davor)'),
      box('gym', 'Gym-Tage der nächsten 4 Wochen'),
      h('label', { class: 'field' }, h('span', {}, 'Uhrzeit fürs Gym'), time),
      h('button', { class: 'btn block big', type: 'button', onclick: async () => {
        const text = buildCalendar({ ...pick, gymTime: time.value || '17:00' });
        const file = new File([text], 'life-reset-erinnerungen.ics', { type: 'text/calendar' });
        close();
        const how = await deliverFile(file);
        if (how !== 'cancelled') lrToast('Kalender-Datei erstellt');
      } }, 'Kalender-Datei erstellen'),
      h('button', { class: 'btn block secondary', type: 'button', style: 'margin-top:8px', onclick: close }, 'Abbrechen'),
    ];
  });
}
