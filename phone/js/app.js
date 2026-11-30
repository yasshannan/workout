// app.js — the starting point. It loads everything once, then shows the
// screen that matches the address after the "#":
//
//   #/today             Heute: the daily plan, prayers, study (the start screen)
//   #/home              Training: start a workout, templates, recovery, backup
//   #/focus             the study stopwatch       #/data      charts of the daily plan
//   #/profile           body, achievements, plan, and links to the rest
//   #/workout           the running workout
//   #/finish/<id>       summary after finishing
//   #/history           all workouts        #/history/<id>     one workout (not exported yet)
//   #/templates         all templates       #/templates/<id>   one template
//   #/backup            export / import
//   #/settings          settings
//   #/bodyweights       body-weight entries
//   #/measurements      body measurements
//
// Each screen is a file in js/screens/ with a function render(container, id).
// It may return a function that is called when the screen is left.

import { h, fill, reducedMotion } from './util.js';
import { openDb } from './db.js';
import { protectBeforeUpdate, askForPersistentStorage } from './safety.js';
import { loadSettings } from './settings.js';
import { loadLibrary } from './library.js';
import { startClock, onTick } from './clock.js';
import { getActive, watchRest, syncWakeLock } from './workout.js';
import { setupServiceWorker, applyUpdateIfIdle } from './update.js';
import { loadLife, totalXp, levelInfo, rankOf } from './life/core.js';
import { watchLife } from './life/events.js';
import { syncAmbient, staticFx, boot } from './life/fx.js';
import { maybeTour } from './life/tour.js';

import * as home from './screens/home.js';
import * as workoutScreen from './screens/workout.js';
import * as finish from './screens/finish.js';
import * as history from './screens/history.js';
import * as workoutDetail from './screens/workoutDetail.js';
import * as templates from './screens/templates.js';
import * as templateEditor from './screens/templateEditor.js';
import * as backup from './screens/backup.js';
import * as settingsScreen from './screens/settings.js';
import * as bodyWeights from './screens/bodyWeights.js';
import * as measurements from './screens/measurements.js';
import * as today from './screens/today.js';
import * as focus from './screens/focus.js';
import * as dataScreen from './screens/data.js';
import * as profile from './screens/profile.js';
import * as planScreen from './screens/plan.js';

/** The five screens of the tab bar: moving between them shows the TV noise (cyberpunk). */
const MAIN = new Set(['today', 'home', 'focus', 'data', 'profile']);

/** Which screen belongs to an address? */
function screenFor(name, id) {
  switch (name) {
    case 'workout': return workoutScreen;
    case 'finish': return finish;
    case 'history': return id ? workoutDetail : history;
    case 'templates': return id ? templateEditor : templates;
    case 'backup': return backup;
    case 'settings': return settingsScreen;
    case 'bodyweights': return bodyWeights;
    case 'measurements': return measurements;
    case 'home': return home;
    case 'focus': return focus;
    case 'data': return dataScreen;
    case 'profile': return profile;
    case 'plan': return planScreen;
    default: return today;
  }
}

/** Where the "back" swipe leads from a screen ('' = nowhere: it is a main screen). */
function parentOf(name, id) {
  if (name === 'history' && id) return '#/history';
  if (name === 'templates' && id) return '#/templates';
  if (name === 'history' || name === 'templates') return '#/home';
  if (name === 'backup' || name === 'measurements' || name === 'settings' || name === 'bodyweights' || name === 'plan') return '#/profile';
  return '';
}

/** How deep a screen is: going deeper slides in from the right, going back from the left. */
function depthOf(name, id) {
  return parentOf(name, id) ? 1 : 0;
}

let leaveScreen = null;     // clean-up function of the screen that is showing
let lastName = '';          // the screen that was showing (for the noise between main screens)
let renderCount = 0;        // lets a slow screen notice that a newer one has started
let lastDepth = 0;
let currentParent = '';

async function showScreen() {
  const [rawName = '', id = null] = location.hash.replace(/^#\/?/, '').split('/');
  const name = rawName || 'today';
  const screen = screenFor(name, id);
  const myTurn = ++renderCount;

  if (leaveScreen) { leaveScreen(); leaveScreen = null; }
  document.querySelectorAll('.sheet-backdrop, .overlay-wrap').forEach((el) => el.remove());

  // Draw into a fresh element, and only show it if the user has not moved on meanwhile.
  const container = h('div', {});
  let cleanup = null;
  try {
    cleanup = await screen.render(container, id ? decodeURIComponent(id) : null);
  } catch (error) {
    console.error(error);
    fill(container, h('div', { class: 'card notice' }, `Etwas ist schiefgelaufen: ${error.message}`));
  }
  if (myTurn !== renderCount) { if (cleanup) cleanup(); return; }
  leaveScreen = cleanup || null;

  // A short slide when moving between screens (none if the phone asks for less motion).
  const depth = depthOf(name, id);
  if (!reducedMotion()) container.classList.add(depth > lastDepth ? 'enter-deeper' : depth < lastDepth ? 'enter-back' : 'enter');
  lastDepth = depth;
  currentParent = parentOf(name, id);

  const swap = () => { if (myTurn !== renderCount) return; document.getElementById('screen').replaceChildren(container); window.scrollTo(0, 0); window.__lrStarted = true; };
  if (MAIN.has(name) && MAIN.has(lastName) && name !== lastName) { try { staticFx(swap); } catch (error) { swap(); report('Übergang', error); } } else swap();
  lastName = name;

  // during a workout the background stands still (saves battery while the screen stays on)
  document.body.classList.toggle('in-workout', screen === workoutScreen);

  // The tab bar is hidden during a workout: the rest timer lives down there.
  const tabbar = document.getElementById('tabbar');
  tabbar.hidden = screen === workoutScreen || screen === finish;
  const tabOf = { history: 'home', templates: 'home', backup: 'profile', settings: 'profile', bodyweights: 'profile', measurements: 'profile', plan: 'profile' };
  tabbar.querySelectorAll('a').forEach((link) => link.classList.toggle('on', link.dataset.tab === (tabOf[name] || name)));

  await syncWakeLock();
  if (screen === home || screen === today) applyUpdateIfIdle();          // a calm moment for a waiting update
}

/** Run a part of the start; if it fails, the rest of the app still starts (the rescue screen lists it). */
function safely(what, fn) {
  try {
    const result = fn();
    if (result && typeof result.catch === 'function') result.catch((error) => report(what, error));
    return result;
  } catch (error) { report(what, error); return undefined; }
}
function report(what, error) {
  console.error(what, error);
  if (window.__lrNote) window.__lrNote(`${what}: ${error && error.message ? error.message : error}`);
}

async function start() {
  const step = (name) => { window.__lrStep = name; };          // the rescue screen shows where a start got stuck
  try {
    step('Datenbank öffnen'); await openDb();
    step('Kopie vor dem Update'); await protectBeforeUpdate();          // first start of a new version: copy everything before it is used
    askForPersistentStorage();
    step('Einstellungen'); await loadSettings();
    step('Übungen'); await loadLibrary();
  } catch (error) {
    fill(document.getElementById('screen'), h('div', { class: 'card notice' }, `Die App konnte nicht starten: ${error.message}`));
    window.__lrStarted = true;
    if (window.__lrNote) window.__lrNote(`Start: ${error.message}`);
    return;
  }
  step('Heute'); try { await loadLife(); } catch (error) { report('Heute laden', error); }      // the training still works without it

  setupSwipeBack();
  setupTypingMode();
  safely('Heute', () => watchLife());                 // level-up and achievements, wherever they happen
  safely('Effekte', () => syncAmbient());             // smog, rain, old TV (cyberpunk only)
  safely('Start-Text', () => boot(rankOf(levelInfo(totalXp()).lvl))     // the boot text, once a day (cyberpunk only)
    .then(() => (location.hash === '#/workout' ? false : maybeTour())));   // then, the very first time: the tour
  startClock();
  onTick(watchRest);                                  // the rest-over signal works on every screen
  window.addEventListener('hashchange', showScreen);

  // An unfinished workout? Go straight back into it.
  step('Erster Bildschirm');
  if (await getActive() && location.hash !== '#/workout') location.hash = '#/workout';
  else await showScreen();

  setupServiceWorker().catch((error) => console.warn('Service worker not available:', error));
}

/**
 * A web app on the iPhone has no "back" swipe of its own. Swiping from the
 * left edge to the right goes back to the screen above (not on main screens
 * and not while a dialog is open).
 */
function setupSwipeBack() {
  let start = null;
  document.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    const blocked = document.querySelector('.sheet-backdrop, .overlay-wrap');
    start = touch.clientX < 28 && currentParent && !blocked ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (event) => {
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = Math.abs(touch.clientY - start.y);
    start = null;
    if (dx > 80 && dy < 60) location.hash = currentParent;
  }, { passive: true });
}

/**
 * While the keyboard is open, the bars fixed at the bottom (tab bar, rest
 * timer) are hidden: on iPhones they would jump up and cover the field you type in.
 */
function setupTypingMode() {
  const typing = (el) => el && el.matches && el.matches('input[type="text"], input[type="search"], textarea');
  document.addEventListener('focusin', (event) => {
    if (typing(event.target)) document.body.classList.add('typing');
  });
  // The bars come back only AFTER the tap that ended the typing is done (or on
  // the next scroll): otherwise the rest bar would appear under the finger in
  // the middle of a tap on "Satz speichern" and catch it.
  document.addEventListener('focusout', (event) => {
    if (typing(event.relatedTarget)) return;
    const show = () => {
      if (!typing(document.activeElement)) document.body.classList.remove('typing');
    };
    ['click', 'scroll'].forEach((name) => window.addEventListener(name, () => queueMicrotask(show), { capture: true, once: true }));
  });
}

start();
