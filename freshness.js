/* When a ledger snapshot stops being proof. No prompts, balances, or account data. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.HQFreshness = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // From 7:10 AM the page needs this morning's 6:55 AM source. An evening update is welcome, not required.
  const PUBLISH = { at: 7 * 60 + 10, need: 6 * 60 + 55, label: '7:10 AM' };
  // Areas whose results are only good until the job is due again. Never list job names here:
  // jobs get renamed and paused, and a name nobody updated keeps an old OK on the page.
  const MARKET = ['investing', 'delivery'];
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const WEEKDAYS = [1, 2, 3, 4, 5];
  const DAY = '(sun|mon|tue|wed|thu|fri|sat)(?:s|r|rs|(?:day|sday|nesday|rsday|urday)s?)?';

  function wall(ms) {
    const p = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(ms));
    const get = (t) => +p.find((x) => x.type === t).value;
    return { day: Math.round(Date.UTC(get('year'), get('month') - 1, get('day')) / 86400000), mins: get('hour') % 24 * 60 + get('minute') };
  }
  const weekday = (day) => (day + 4) % 7; // day 0, Jan 1 1970, was a Thursday

  // Days and times of a schedule as the ledger words it: "Mon-Fri hourly 8:35 AM-4:35 PM", "Daily 7:10 AM, 7:10 PM".
  // Null when it names no time of day.
  function readSchedule(text) {
    const s = String(text || '').toLowerCase().replace(/\([^)]*\)?/g, ' '); // a note in brackets is not the schedule
    const times = [...s.matchAll(/\b(\d{1,2})(?::(\d\d))?\s*([ap])m\b/g)]
      .map((m) => (m[1] % 12 + (m[3] === 'p' ? 12 : 0)) * 60 + +(m[2] || 0)).sort((a, b) => a - b);
    if (!times.length) return null;
    const days = new Set(/\bweekdays?\b/.test(s) ? WEEKDAYS : []);
    for (const m of s.matchAll(new RegExp('\\b' + DAY + '\\b(?:\\s*(?:[-–—]|to|through)\\s*' + DAY + '\\b)?', 'g'))) {
      const last = DAYS.indexOf(m[2] || m[1]);
      for (let d = DAYS.indexOf(m[1]); ; d = (d + 1) % 7) { days.add(d); if (d === last) break; }
    }
    return { days: days.size ? days : new Set(DAYS.keys()), times: times };
  }

  // Was this job due between the snapshot and now? Only its first run of a weekday counts,
  // so a snapshot taken after that run stands for the rest of the day.
  function dueSince(cadence, led, now) {
    const plan = readSchedule(cadence);
    for (let day = led.day; day <= now.day; day++) {
      if (!WEEKDAYS.includes(weekday(day)) || (plan && !plan.days.has(weekday(day)))) continue;
      const from = day === led.day ? led.mins : -1, to = day === now.day ? now.mins : 1439;
      const first = plan ? plan.times[0] : from + 1; // a schedule nobody can read could be due at any time
      if (first > from && first <= to) return true;
    }
    return false;
  }

  // areas: the ledger's own. demote holds the market tasks whose recorded result is out of date.
  function assess(nowMs, asOfISO, areas) {
    const stamp = Date.parse(asOfISO);
    if (!Number.isFinite(stamp) || stamp > nowMs) {
      return { missed: true, missedLabel: PUBLISH.label, demote: [] };
    }
    const now = wall(nowMs), led = wall(stamp);
    const gap = now.day - led.day;
    // Local calendar days make this work across both daylight-saving boundaries.
    const ageLimit = now.mins < PUBLISH.at ? 1 : 0;
    const covered = gap < ageLimit || (gap === ageLimit && led.mins >= PUBLISH.need);
    const missed = !covered || nowMs - stamp > 26 * 3600000;
    const demote = (areas || []).filter((a) => MARKET.includes(a.id))
      .flatMap((a) => a.tasks.filter((t) => dueSince(t.c, led, now)));
    return { missed: missed, missedLabel: missed ? PUBLISH.label : '', demote: demote };
  }

  // The next time a daily schedule comes round, such as "7:10 PM". Null when it can't be told from the words.
  assess.next = function (cadence, nowMs) {
    const plan = readSchedule(cadence), now = wall(nowMs);
    if (!plan || plan.days.size < 7) return null;
    const at = plan.times.find((t) => t > now.mins) ?? plan.times[0], h = Math.floor(at / 60);
    return (h % 12 || 12) + ':' + String(at % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
  };
  return assess;
});
