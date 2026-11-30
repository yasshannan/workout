// life/plan.js — the fixed plan of the "Heute" part (taken over from Life Reset).
//
// The tasks, times and texts are set here, in one place. To change the plan
// (another wake-up time, a new task), change this file: the ids of existing
// tasks must stay, because the ticked days refer to them.

export const CUT = 4;   // a day ends at 4 in the morning: after midnight still counts as the evening before

export const CONFIG = {
  wake: '06:45', phone: '22:15', bed: '22:45', focusMin: 50,
  city: { name: 'Wien', lat: 48.2082, lng: 16.3738 }, asrFactor: 2,    // Asr after Hanafi
};

export const XP = { min: 15, core: 10, bonus: 20 };
export const XP_FULL = 50;            // a strong day
export const KIND = { min: 'Minimum', core: 'Pflicht', bonus: 'Bonus' };

export const RANKS = [[1, 'Rookie'], [3, 'Streetkid'], [5, 'Runner'], [8, 'Netrunner'], [12, 'Ghost'], [16, 'Chrome'], [20, 'Legende']];

export const SECTIONS = [['morgen', 'Morgen'], ['tag', 'Tag'], ['abend', 'Abend']];

const NEW = '2026-11-29';

/**
 * kind: min (the safety net: all of them keep the streak), core, bonus.
 * attr: which attribute the task trains. time: a fixed time from CONFIG.
 * prayer: one of the five prayers. days: only on these weekdays (0 = Sunday).
 * since: only from this day on. gym: ticked by itself when a workout is finished.
 */
export const TASKS = [
  { id: 'aufstehen', text: 'Aufstehen', kind: 'min', sec: 'morgen', attr: 'wil', time: 'wake', why: 'Jeden Tag zur selben Zeit, auch am Wochenende. In einer Harvard-Studie hatten Studierende mit unregelmäßigem Schlafrhythmus schlechtere Noten (Phillips u. a., 2017).' },
  { id: 'fajr', text: 'Fajr', kind: 'core', sec: 'morgen', attr: 'sel', prayer: 'fajr', since: NEW },
  { id: 'bett', text: 'Bett machen', kind: 'core', sec: 'morgen', attr: 'wil' },
  { id: 'duschen', text: 'Duschen', kind: 'min', sec: 'morgen', attr: 'cha' },
  { id: 'zaehne', text: 'Zähneputzen', kind: 'core', sec: 'morgen', attr: 'cha' },
  { id: 'kleidung', text: 'Frische Kleidung', kind: 'core', sec: 'morgen', attr: 'cha' },
  { id: 'licht', text: 'Tageslicht 10 Min', kind: 'core', sec: 'morgen', attr: 'vit', since: NEW, why: 'Morgens raus ans Licht stellt deine innere Uhr: abends früher müde, morgens leichter wach (Wright u. a., 2013).' },
  { id: 'kreatin', text: 'Kreatin', kind: 'core', sec: 'morgen', attr: 'str', since: NEW, why: '3 bis 5 g am Tag, mit Wasser, die Uhrzeit ist egal. Wichtig ist nur jeden Tag. Gut belegt für mehr Kraft im Training (Kreider u. a., 2017). Für das Gedächtnis gibt es erste Hinweise (Avgerinos u. a., 2018).' },
  { id: 'vitd', text: 'Vitamin D', kind: 'core', sec: 'morgen', attr: 'vit', since: NEW, why: 'Zum Frühstück mit etwas Fett, dann nimmt der Körper es besser auf. Im Winter ist die Sonne in Wien zu schwach, damit die Haut genug davon bildet. Dosis wie auf der Packung oder vom Arzt.' },
  { id: 'lernen', text: 'Lernen', kind: 'min', sec: 'tag', attr: 'int', study: true, why: 'Du sagst, wann und wie lange, passend zu jedem Fach. Tipp: Handy in ein anderes Zimmer. In einer Studie schnitten Leute schlechter ab, wenn das Handy nur auf dem Tisch lag (Ward u. a., 2017).' },
  { id: 'abfragen', text: 'Selbst abfragen', kind: 'core', sec: 'tag', attr: 'int', since: NEW, why: 'Buch zu, alles aufschreiben, was du noch weißt, dann vergleichen. Abrufen festigt Wissen stärker als nochmal lesen (Roediger & Karpicke, 2006).' },
  { id: 'dhuhr', text: 'Dhuhr', kind: 'core', sec: 'tag', attr: 'sel', prayer: 'dhuhr', since: NEW },
  { id: 'wiederholen', text: 'Gestern wiederholen', kind: 'core', sec: 'tag', attr: 'int', since: NEW, why: '10 Minuten den Stoff von gestern durchgehen. Verteilt lernen schlägt Pauken am Stück, das ist eine der am besten belegten Lernmethoden (Cepeda u. a., 2006; Dunlosky u. a., 2013).' },
  { id: 'asr', text: 'Asr', kind: 'core', sec: 'tag', attr: 'sel', prayer: 'asr', since: NEW },
  { id: 'gymO', text: 'Gym · Oberkörper', kind: 'core', sec: 'tag', attr: 'str', days: [1, 4], gym: true, why: 'Wird von selbst abgehakt, wenn du ein Training beendest. Regelmäßiger Sport hängt mit besserem Gedächtnis zusammen, in einer Studie wuchs sogar der Hippocampus (Erickson u. a., 2011).' },
  { id: 'gymU', text: 'Gym · Beine', kind: 'core', sec: 'tag', attr: 'str', days: [2, 5], gym: true, why: 'Wird von selbst abgehakt, wenn du ein Training beendest. Regelmäßiger Sport hängt mit besserem Gedächtnis zusammen, in einer Studie wuchs sogar der Hippocampus (Erickson u. a., 2011).' },
  { id: 'spazier', text: 'Spaziergang 30 Min', kind: 'core', sec: 'tag', attr: 'str', restDays: true, why: 'An Gym-freien Tagen trotzdem bewegen. Schon Gehen verbessert Stimmung und Konzentration.' },
  { id: 'maghrib', text: 'Maghrib', kind: 'core', sec: 'abend', attr: 'sel', prayer: 'maghrib', since: NEW },
  { id: 'quran', text: 'Quran lesen', kind: 'bonus', sec: 'abend', attr: 'sel', since: NEW },
  { id: 'schach', text: 'Schach', kind: 'bonus', sec: 'abend', attr: 'int', since: NEW, why: 'Eine Partie oder 15 Minuten Taktikaufgaben, z. B. kostenlos auf Lichess. Trainiert Vorausdenken und Konzentration. Ehrlich gesagt: Dass Schach allgemein schlauer macht, ist kaum belegt (Sala & Gobet, 2017). Besser wirst du vor allem im Schach selbst, und das macht Spaß.' },
  { id: 'lesen', text: 'Buch lesen 20 Min', kind: 'core', sec: 'abend', attr: 'int', since: NEW, why: 'Wer viel liest, hat in Studien mehr Wortschatz und besseres Textverständnis (Mol & Bus, 2011).' },
  { id: 'isha', text: 'Isha', kind: 'core', sec: 'abend', attr: 'sel', prayer: 'isha', since: NEW },
  { id: 'handy', text: 'Handy weg', kind: 'core', sec: 'abend', attr: 'wil', time: 'phone', why: 'Bildschirmlicht am Abend verschiebt das Schlafhormon Melatonin und macht dich am nächsten Morgen müder (Chang u. a., 2015).' },
  { id: 'schlafen', text: 'Schlafen', kind: 'core', sec: 'abend', attr: 'vit', time: 'bed', why: '8 Stunden bis 6:45. Im Schlaf speichert dein Gehirn, was du tagsüber gelernt hast (Diekelmann & Born, 2010).' },
];
/** Only in Ramadan (Hijri month 9, or switched on in the plan). A bonus: it never lowers a day. */
export const FAST_TASK = { id: 'fasten', text: 'Fasten', kind: 'bonus', sec: 'morgen', attr: 'sel', fast: true, why: 'Im Ramadan: Suhur vor Fajr, Iftar bei Maghrib. Training am besten nach dem Iftar, mit genug Wasser und Eiweiß.' };

/** The weekdays of the two gym tasks until the plan says otherwise (0 = Sunday). */
export const GYM_DAYS = { gymO: [1, 4], gymU: [2, 5] };

export const PRAYERS = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];

export const ATTRS = [
  { id: 'int', short: 'INT', name: 'Intelligenz', part: 'Gehirn', color: '#4FB3BF' },
  { id: 'str', short: 'STR', name: 'Kraft', part: 'Arme & Beine', color: '#B0454F' },
  { id: 'vit', short: 'VIT', name: 'Vitalität', part: 'Herz', color: '#5E9E80' },
  { id: 'cha', short: 'CHA', name: 'Ausstrahlung', part: 'Gesicht & Haut', color: '#B04C7C' },
  { id: 'wil', short: 'WIL', name: 'Willenskraft', part: 'Rumpf & Wirbelsäule', color: '#C9A24A' },
  { id: 'sel', short: 'SEL', name: 'Seele', part: 'Inneres Licht', color: '#E2D9C4' },
];

export const TIPS = {
  int: 'Jede Minute Lernen lädt dein Gehirn auf, egal welches Fach. Eine Aufgabe, kein Handy.',
  str: 'Jedes beendete Training und jeder harte Satz baut Kraft auf. Auch ein schneller Spaziergang zählt.',
  vit: 'Schlaf ist dein Akku. Halte deine Schlafenszeit ein, dann schlägt das Herz ruhiger.',
  cha: 'Frisch geduscht und angezogen in den Tag. Das verändert, wie du dich fühlst.',
  wil: 'Sofort aufstehen, wenn der Wecker klingelt, trainiert deinen Willen am stärksten.',
  sel: 'Die fünf Gebete geben deinem Tag einen festen Rahmen. Jedes ist eine kleine Pause vom Lärm.',
};

export const DIRECTIVES = ['Draußen regnet es. Drinnen machst du weiter.', 'Niemand sieht zu. Genau deshalb zählt es.', 'Die Stadt schläft nie. Du schon, um 22:45.',
  'Kein Glanz, nur Wiederholung. So wird man stark.', 'Ein Haken nach dem anderen. Mehr braucht es nicht.', 'Müde ist okay. Aufgeben nicht.', 'Nie zweimal hintereinander auslassen.',
  'Das Handy kann warten. Dein Ziel nicht.', 'Erst aufstehen. Die Motivation kommt danach.', 'Buch zu, Kopf an: Was weißt du noch?', 'Fünfzig Minuten. Eine Aufgabe. Kein Handy.',
  'Fortschritt ist leise. Bleib dran.', 'Auch im Grau kommt man voran.', 'Wer pünktlich schläft, gewinnt den Morgen.', 'Eine Wiederholung mehr als letztes Mal. Das ist alles.'];

