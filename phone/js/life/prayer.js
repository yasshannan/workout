// life/prayer.js — prayer times, worked out on the phone (no internet needed).
// Method: Muslim World League (Fajr 18°, Isha 17°); Asr after Hanafi (shadow
// factor 2) or Standard (1). Times are minutes after local midnight.

const rad = (d) => d * Math.PI / 180;
const deg = (r) => r * 180 / Math.PI;
const sin = (d) => Math.sin(rad(d));
const cos = (d) => Math.cos(rad(d));
const tan = (d) => Math.tan(rad(d));
const asin = (x) => deg(Math.asin(x));
const acos = (x) => deg(Math.acos(x));
const atan2 = (y, x) => deg(Math.atan2(y, x));
const acot = (x) => deg(Math.atan(1 / x));
const fix = (a, b) => { const r = a - b * Math.floor(a / b); return r < 0 ? r + b : r; };

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

function sunPos(jd) {
  const D = jd - 2451545;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
}

/** { fajr, sunrise, dhuhr, asr, maghrib, isha } in minutes after midnight (local time of the phone). */
export function prayerTimes(y, m, d, lat, lng, asrFactor) {
  const tz = -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60;
  const jd = julian(y, m, d) - lng / (15 * 24);
  const mid = (t) => fix(12 - sunPos(jd + t).eqt, 24);
  const ang = (a, t, ccw) => {
    const dc = sunPos(jd + t).decl;
    const T = acos((-sin(a) - sin(dc) * sin(lat)) / (cos(dc) * cos(lat))) / 15;
    return mid(t) + (ccw ? -T : T);
  };
  const asrT = (f, t) => { const dc = sunPos(jd + t).decl; return ang(-acot(f + tan(Math.abs(lat - dc))), t); };
  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const p = {};
    for (const k in t) p[k] = t[k] / 24;
    t = { fajr: ang(18, p.fajr, true), sunrise: ang(0.833, p.sunrise, true), dhuhr: mid(p.dhuhr), asr: asrT(asrFactor, p.asr), maghrib: ang(0.833, p.maghrib), isha: ang(17, p.isha) };
  }
  const night = 24 - (t.maghrib - t.sunrise);
  if (Number.isNaN(t.fajr)) t.fajr = t.sunrise - night * 18 / 60;      // far north in summer
  if (Number.isNaN(t.isha)) t.isha = t.maghrib + night * 17 / 60;
  const out = {};
  for (const k in t) out[k] = Math.round((t[k] + tz - lng / 15) * 60);
  return out;
}
