// settings.js — the user's settings, kept in memory and saved in the database.
//
// The app always works in kg, makes no sound and does not ask for effort (RPE).
// Those are not settings, they are simply how the app works.

import { getMeta, setMeta } from './db.js';

export const DEFAULT_SETTINGS = {
  defaultRestSec: 120,   // rest timer target for exercises without their own
  vibrateOn: true,       // vibrate when the rest time is up
  keepScreenOn: true,    // keep the screen on during a workout (Screen Wake Lock)
  theme: 'cyber',        // 'cyber' (the default since 1.2), 'auto' (follow the phone), 'light' or 'dark'
  barKg: 20,             // weight of the empty bar, for the plate calculator
  palette: 'term',       // cyberpunk colour scheme: 'term' (terminal, default), 'smog', 'dunst' or 'regen'
  crt: true,             // cyberpunk: the old-TV look (lines, dark corners)
  effects: 'full',       // 'full' or 'calm': rain, smog and light beams move (calm: still, saves battery)
  bigMode: false,        // gym mode: extra big numbers and buttons in the workout
  sounds: false,         // short tones for level-up and the study break (never during a workout)
  termOnce: true,        // 1.4 switched an older app to the terminal look once (see loadSettings)
};

let current = { ...DEFAULT_SETTINGS };

/** Only the known settings, with their default where something is missing. */
function clean(saved) {
  const result = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (saved && key in saved) result[key] = saved[key];
  }
  return result;
}

/** Load the saved settings once at start-up. */
export async function loadSettings() {
  const saved = await getMeta('settings', {});
  current = clean(saved);
  // saved by a version before 1.2 with the old default: switch to the new cyberpunk look once
  if (saved && Object.keys(saved).length && !('crt' in saved) && saved.theme === 'auto') {
    current.theme = 'cyber';
    await setMeta('settings', current);
  }
  // 1.4: the terminal colours become the default; switch once (Settings can go back to Smog, Dunst, Regen)
  if (saved && Object.keys(saved).length && !saved.termOnce) {
    current = clean({ ...current, palette: 'term', termOnce: true });      // a chosen Hell / Dunkel stays
    await setMeta('settings', current);
  }
  applyTheme();
  return current;
}

/** The current settings (read-only: use updateSettings to change them). */
export function settings() {
  return current;
}

/** Change one or more settings and save them. */
export async function updateSettings(patch) {
  current = clean({ ...current, ...patch });
  await setMeta('settings', current);
  applyTheme();
}

/** True if the app is currently shown in light colours. */
export function isLightMode() {
  if (current.theme === 'light') return true;
  if (current.theme === 'dark' || current.theme === 'cyber') return false;
  return !window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Put the chosen theme on <html>, so theme.css picks the right colours. */
/** The simple mode (from the rescue screen): dark, no effects, no boot text, no tour. */
export function safeMode() { try { return localStorage.getItem('lr.safe') === '1'; } catch { return false; } }

export function applyTheme() {
  const light = isLightMode();
  const safe = safeMode();
  const cyber = current.theme === 'cyber' && !safe;
  document.documentElement.dataset.theme = cyber ? 'cyber' : light && !safe ? 'light' : 'dark';
  document.documentElement.dataset.palette = current.palette;
  document.documentElement.classList.toggle('calm', current.effects === 'calm' || safe);
  document.documentElement.classList.toggle('big-mode', Boolean(current.bigMode));
  // the colour of the status bar: one tag, now that the app has decided
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.removeAttribute('media');
    meta.content = cyber ? ({ dunst: '#0A0604', regen: '#07090B', term: '#020503' }[current.palette] || '#05080B') : light ? '#e7e7e7' : '#000000';
  });
  // a copy for index.html, so the next start draws the right colours at once
  try {
    localStorage.setItem('theme', current.theme);      // 'auto': the phone decides
    localStorage.setItem('palette', current.palette);
  } catch { /* private mode */ }
}

// In 'auto' mode, follow the phone when it switches between light and dark.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
