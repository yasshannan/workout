// life/events.js — what happens after a change anywhere in the "Heute" part:
// a new level, a new achievement, a strong day.

import { totalXp, levelInfo, rankOf, newBadges, onLifeChange } from './core.js';
import { showLevelUp, showAchievement, lrToast, beep } from './fx.js';
import { XP_FULL } from './plan.js';

let lastLevel = null;
let watching = false;

/** Start watching (once, at start-up). */
export function watchLife() {
  if (watching) return;
  watching = true;
  lastLevel = levelInfo(totalXp()).lvl;
  newBadges();                      // the first time: remember what is already earned, show nothing
  onLifeChange(async () => {
    const lvl = levelInfo(totalXp()).lvl;
    if (lastLevel !== null && lvl > lastLevel) showLevelUp(lvl, rankOf(lvl));
    lastLevel = lvl;
    const fresh = await newBadges();
    fresh.forEach((badge, i) => setTimeout(() => showAchievement(badge), 700 + i * 3600));
  });
}

/** The message after a tick: a strong day, or the safety net done. */
export function dayMessage({ before, after, gained }) {
  if (gained <= 0 || after === before) return false;
  if (after === 'full') { lrToast(`Starker Tag! +${XP_FULL} XP`, 'var(--green, #5E9E80)'); beep(1046, 2); return true; }
  if (after === 'min') { lrToast('Minimum gesichert. Serie sicher.', 'var(--green, #5E9E80)'); return true; }
  return false;
}
