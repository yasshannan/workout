// screens/settings.js — all settings on one page.

import { h, fill, go, toast, isInstalled, formatDateTime, confirmSheet } from '../util.js';
import { APP_VERSION } from '../version.js';
import { lastUpdateBackup, restoreMissing } from '../safety.js';
import { settings, updateSettings, safeMode } from '../settings.js';
import { chipGroup, toggle, stepper, settingRow } from '../components.js';
import { parseNumber } from '../format.js';
import { vibrate, vibrationSupported, wakeLockSupported } from '../device.js';
import { syncWakeLock } from '../workout.js';
import { getAppVersion, checkForUpdate, applyUpdateIfIdle } from '../update.js';
import { openExercisePicker } from '../dialogs/exercisePicker.js';
import { icon } from '../icons.js';
import { syncAmbient } from '../life/fx.js';
import { showTour } from '../life/tour.js';

export async function render(root) {
  const s = settings();
  const version = await getAppVersion();
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
  const backup = await lastUpdateBackup();

  const theme = chipGroup({
    options: [{ id: 'cyber', label: 'Cyberpunk' }, { id: 'dark', label: 'Dunkel' }, { id: 'light', label: 'Hell' }, { id: 'auto', label: 'Auto' }],
    selected: new Set([s.theme]), required: true, fill: true,
    onChange: async (selected) => { await updateSettings({ theme: [...selected][0] }); syncAmbient(); },
  });
  theme.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';   // four choices: two rows, nothing cut off
  const palette = chipGroup({
    options: [{ id: 'term', label: 'Terminal' }, { id: 'smog', label: 'Smog' }, { id: 'dunst', label: 'Dunst' }, { id: 'regen', label: 'Regen' }],
    selected: new Set([s.palette]), required: true, fill: true,
    onChange: async (selected) => { await updateSettings({ palette: [...selected][0] }); },
  });
  palette.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';

  fill(root,
    h('h1', {}, 'Einstellungen'),
    safeMode() ? h('div', { class: 'card notice', id: 'safe-note' },
      h('div', {}, 'Einfacher Modus: dunkel, ohne Effekte. Er wurde im Rettungsmodus eingeschaltet.'),
      h('button', { class: 'btn small', type: 'button', onclick: () => { try { localStorage.removeItem('lr.safe'); } catch { /* */ } location.reload(); } }, 'Einfacher Modus aus')) : null,
    h('div', { class: 'field' }, h('span', {}, 'Aussehen'), theme,
      h('p', { class: 'small muted' }, 'Cyberpunk: eine Stadt bei Nacht, Smog und Regen. Auto folgt dem iPhone (hell oder dunkel).')),
    h('div', { class: 'field' }, h('span', {}, 'Farben (Cyberpunk)'), palette,
      h('p', { class: 'small muted' }, 'Terminal: grüne Schrift auf Schwarz, wie Code. Smog: Bernstein und Türkis. Dunst: warmes Orange. Regen: Cyan und Pink.')),
    settingRow('Bewegte Effekte',
      toggle(s.effects !== 'calm', async (on) => { await updateSettings({ effects: on ? 'full' : 'calm' }); }, 'Bewegte Effekte'),
      'Regen, Smog und Lichtkegel bewegen sich. Aus: alles steht still, schont den Akku. Im Training steht es immer still.'),
    settingRow('Alter Fernseher',
      toggle(s.crt, async (on) => { await updateSettings({ crt: on }); syncAmbient(); }, 'Alter Fernseher'),
      'Dunkle Ecken und ein leichtes Flackern wie bei einem Röhrenbildschirm.'),
    settingRow('Töne',
      toggle(s.sounds, (on) => updateSettings({ sounds: on }), 'Töne'),
      'Kurze Töne bei Level-Aufstieg, Erfolgen und der Lernpause. Im Training nie.'),

    h('h2', {}, 'Pausen-Timer'),
    stepper({
      label: 'Standard-Pause zwischen Sätzen (Sekunden)', value: s.defaultRestSec, step: 15,
      onChange: (text) => updateSettings({ defaultRestSec: Math.min(900, Math.max(15, Math.round(parseNumber(text)) || 15)) }),
    }),
    settingRow('Vibrieren',
      toggle(s.vibrateOn, (on) => updateSettings({ vibrateOn: on }), 'Vibrieren'),
      vibrationSupported()
        ? 'Ein kurzes Ticken, wenn du einen Satz speicherst. Das iPhone erlaubt Web-Apps Vibration nur direkt nach einem Tipp, darum blinkt am Ende der Pause der ganze Bildschirmrand statt zu vibrieren. Spürst du beim Test nichts: iPhone-Einstellungen → Töne & Haptik → Systemhaptik einschalten.'
        : 'Hier kein iPhone: am Ende der Pause blinkt der Bildschirmrand.'),
    h('div', { class: 'spacer' }),
    h('div', { class: 'row' },
      h('button', { class: 'btn secondary', onclick: vibrate }, 'Vibration testen')),

    settingRow('Gym-Modus',
      toggle(s.bigMode, (on) => updateSettings({ bigMode: on }), 'Gym-Modus'),
      'Extra große Zahlen und Knöpfe im Training, gut lesbar mit Abstand und verschwitzten Händen.'),

    h('h2', {}, 'Langhantel'),
    stepper({
      label: 'Gewicht der leeren Stange (kg)', value: String(s.barKg).replace('.', ','), step: 2.5, decimal: true,
      onChange: (text) => { const kg = parseNumber(text); if (kg > 0) updateSettings({ barKg: kg }); },
    }),
    h('p', { class: 'small muted' }, 'Für den Scheibenrechner („Pro Seite: 20 + 10“) und die Aufwärmsätze.'),

    h('h2', {}, 'Bildschirm'),
    settingRow('Bildschirm im Training anlassen',
      toggle(s.keepScreenOn, async (on) => { await updateSettings({ keepScreenOn: on }); await syncWakeLock(); }, 'Bildschirm anlassen'),
      wakeLockSupported() ? 'Über das Home-Bildschirm-Symbol ab iOS 18.4.' : 'Braucht iOS 16.4 oder neuer.'),

    h('h2', {}, 'Daten'),
    h('div', { class: 'stack' },
      h('button', { class: 'btn block secondary', onclick: () => openExercisePicker({ title: 'Übungen' }) }, 'Übungen'),
      h('button', { class: 'btn block secondary', onclick: () => go('#/backup') }, 'Export / Import'),
      h('button', { class: 'btn block secondary', onclick: () => go('#/bodyweights') }, 'Körpergewicht-Einträge'),
      h('button', { class: 'btn block secondary', onclick: () => go('#/measurements') }, 'Körpermaße')),

    h('h2', {}, 'Schutz bei Updates'),
    updateProtection(backup),

    h('h2', {}, 'Info'),
    h('div', { class: 'card about' },
      icon('logo', 'about-logo'),
      h('div', {},
        h('div', { class: 'about-name' }, 'Life Reset'),
        h('div', { class: 'small muted' }, `Version ${APP_VERSION} · fürs iPhone`),
        h('div', { class: 'small muted' }, 'Alle Daten bleiben auf diesem iPhone, bis du sie exportierst.'))),
    h('div', { class: 'card small' },
      h('div', {}, `App-Version: ${version}`),
      h('div', {}, `Vom Home-Bildschirm geöffnet: ${isInstalled() ? 'ja' : 'nein'}`),
      h('div', {}, `Speicher vor Aufräumen geschützt: ${persisted ? 'ja' : 'nein (iOS entscheidet selbst)'}`),
      h('div', { class: 'spacer' }),
      h('button', {
        class: 'btn small secondary',
        onclick: async () => {
          const reached = await checkForUpdate();
          toast(reached ? 'Geprüft. Eine neue Version installiert sich von selbst.' : 'Prüfen nicht möglich (offline oder lokal).');
          applyUpdateIfIdle();
        },
      }, 'Nach Update suchen'),
      h('button', { class: 'btn small secondary', onclick: () => showTour() }, 'Einführung noch einmal')));
}

/** Updates never delete data; the copy from the last update can bring missing things back. */
function updateProtection(backup) {
  const versions = backup
    ? `vor dem Update ${backup.fromVersion ? `von ${backup.fromVersion} ` : ''}auf ${backup.toVersion || APP_VERSION}`
    : '';
  return h('div', { class: 'card small' },
    h('p', {}, 'Updates löschen keine Daten. Vor jedem Update legt die App auf dem iPhone eine Kopie von allem an.'),
    backup
      ? [
          h('p', { class: 'muted' }, `Letzte Kopie: ${formatDateTime(backup.createdAt)} (${versions}).`),
          h('button', {
            class: 'btn block secondary',
            onclick: async () => {
              const ok = await confirmSheet('Alles zurückholen, was in der Kopie ist, aber jetzt fehlt? '
                + 'Was da ist, bleibt unverändert. Auch seit dem Update Gelöschtes kommt zurück.', 'Zurückholen');
              if (!ok) return;
              const count = await restoreMissing();
              toast(count > 0 ? `${count} ${count === 1 ? 'Eintrag' : 'Einträge'} zurückgeholt` : 'Es fehlt nichts.');
              if (count > 0) setTimeout(() => location.reload(), 900);    // read everything again
            },
          }, 'Fehlende Daten zurückholen'),
        ]
      : h('p', { class: 'muted' }, 'Noch keine Kopie: sie entsteht beim nächsten Update. Nach einem Export ist die Exportdatei deine Sicherung.'));
}

