// What ran, what stopped and what is next, in plain words.
import { HQ_ROOM, ROOMS, clock, dayOf, dayText, eastern, findApp, moment, readStamp, toIso, toMs, weekdayOf, whenText } from './shared.mjs';

const STALE_HOURS = 14; // the feed is rewritten just after 6:55 AM and 6:55 PM
const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// Turns the text of ledger.js into the object it holds, for places that cannot run it as a script.
export const readLedger = text => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));

// ---- Schedules
const minutesOf = hhmm => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3);

function slots(schedule) {
  if (!schedule.hourly) return (schedule.times || []).map(minutesOf).sort((a, b) => a - b);
  const out = [];
  for (let m = minutesOf(schedule.hourly.from); m <= minutesOf(schedule.hourly.to); m += 60) out.push(m);
  return out;
}

// Weeks are numbered the ISO way: a week belongs to the year its Thursday is in.
function isoWeek(day) {
  const thursday = day - (weekdayOf(day) + 6) % 7 + 3;
  const year = new Date(thursday * 864e5).getUTCFullYear();
  return Math.floor((thursday - Date.UTC(year, 0, 1) / 864e5) / 7) + 1;
}

function runsOn(schedule, day) {
  if (schedule.start && day < dayOf(schedule.start)) return false;
  if (schedule.end && day > dayOf(schedule.end)) return false;
  if (schedule.weeks === 'odd' && isoWeek(day) % 2 === 0) return false;
  return schedule.days.includes(DAY_NAMES[weekdayOf(day)]);
}

export function nextRun(schedule, after) {
  if (!schedule) return null;
  const from = Math.max(eastern(after).day, schedule.start ? dayOf(schedule.start) : 0);
  for (let day = from; day < from + 40; day++) {
    if (!runsOn(schedule, day)) continue;
    const at = slots(schedule).map(m => moment(day, m)).find(t => t > toMs(after));
    if (at) return at;
  }
  return null;
}

// The latest scheduled time after one moment and no later than another.
function lastDue(schedule, after, until) {
  if (!schedule) return null;
  for (let day = eastern(until).day; day >= eastern(after).day; day--) {
    if (!runsOn(schedule, day)) continue;
    const at = slots(schedule).map(m => moment(day, m)).reverse().find(t => t <= toMs(until));
    if (at) return at > toMs(after) ? at : null;
  }
  return null;
}

// ---- Why a job stopped
const REASONS = [
  { test: /usage limit/i, one: 'at the usage limit', count: n => `${n} stopped at the usage limit` },
  { test: /time(?:d)?[ -]?out/i, one: 'because it ran out of time', count: n => `${n} ran out of time` },
  { test: /permission|denied|no access|sign[ -]?in/i, one: 'because it could not get in', count: n => `${n} could not get in` },
  { test: /cancel/i, one: 'because it was cancelled', count: n => `${n} ${n === 1 ? 'was' : 'were'} cancelled` },
  { test: /^/, one: 'with an error', count: n => `${n} stopped with an error` }
];

const AREA_ROOM = { sports: 'Sports Hub', cards: 'Card Vault', golf: 'Caddie HQ', investing: 'Portfolio' };
const roomOf = name => name === HQ_ROOM ? name : findApp(name)?.app ?? HQ_ROOM;
const byTime = (a, b) => toMs(b.at) - toMs(a.at);
const jobs = n => `${n} job${n === 1 ? '' : 's'}`;

/**
 * ledger: window.HQ_LEDGER, as ledger.js holds it.
 * roster: roster.json.
 * chatgptRuns: `[{ name, app, at, ok?, reason? }]`, `at` as an ISO time, or an ISO day if the time is unknown.
 */
export function jobsToday(ledger, roster, now, chatgptRuns = []) {
  const list = Array.isArray(roster) ? roster : roster?.jobs || [];
  const off = Array.isArray(roster) ? [] : roster?.off || [];
  const asOf = toMs(ledger?.asOfISO);
  const known = Number.isFinite(asOf);
  const today = eastern(now).day;
  // A check from an earlier day still says what happened that day.
  const since = known ? Math.min(eastern(asOf).day, today) : today;
  const unlisted = [];

  const rows = [];
  for (const area of ledger?.areas || []) {
    for (const task of area.tasks || []) {
      const mine = job => job.feed === task.n && (!job.area || job.area === area.name);
      const job = list.find(mine);
      const gone = !job && off.find(mine);
      if (!job && !gone) unlisted.push(`${area.name}: ${task.n}`);
      rows.push({
        id: job?.id ?? null, name: job?.name ?? gone?.name ?? task.n, who: job?.who ?? gone?.who ?? 'Claude',
        app: job?.app ?? gone?.app ?? AREA_ROOM[area.id] ?? HQ_ROOM,
        at: known ? readStamp(task.l, asOf) : null, result: task.s, reason: task.r || '', job, off: Boolean(gone)
      });
    }
  }
  for (const run of chatgptRuns) {
    const dayOnly = /^\d{4}-\d\d-\d\d$/.test(run.at) ? run.at : null;
    const at = dayOnly ? moment(dayOf(dayOnly), 0) : toMs(run.at);
    rows.push({
      id: null, name: run.name, who: run.who || 'ChatGPT', app: roomOf(run.app), dayOnly,
      at: Number.isFinite(at) ? at : null, result: run.ok === false ? 'fail' : 'ok', reason: run.reason || '', off: false
    });
  }

  const when = r => r.at === null ? null : r.dayOnly ? dayText(r.at, now) : whenText(r.at, now);
  const show = (r, text, more) => ({
    id: r.id, name: r.name, app: r.app, who: r.who, at: r.at === null ? null : r.dayOnly || toIso(r.at), when: when(r), text, ...more
  });
  const recent = r => r.at !== null && r.at <= toMs(now) && eastern(r.at).day >= since;

  // One row per job, with its latest good run.
  const good = rows.filter(r => r.result === 'ok' && r.at !== null).sort(byTime);
  const fresh = good.filter((r, i) => recent(r) && good.findIndex(o => o.name === r.name && o.app === r.app && o.who === r.who) === i);
  const ran = fresh.map(r => show(r, `Ran ${when(r)}`));

  const ended = r => r.job?.schedule?.end && dayOf(r.job.schedule.end) < today;
  const failures = rows.filter(r => r.result === 'fail' && !r.off && !ended(r)).sort(byTime);
  const why = r => REASONS.find(x => x.test.test(r.reason));
  const stopped = failures.map(r => {
    const due = r.job && r.at !== null ? lastDue(r.job.schedule, r.at, now) : null;
    const next = r.job ? nextRun(r.job.schedule, now) : null;
    // Being due again is a fact of the schedule. Whether that run worked is not known until the next check.
    const again = due && due > asOf ? `Was due again ${whenText(due, now)}. The next check will show it.` : next ? `Next try ${whenText(next, now)}.` : null;
    return show(r, `Stopped ${when(r) ? when(r) + ', ' : ''}${why(r).one}`, { reason: why(r).one, again });
  });

  // Started, but the feed holds no result. Never counted as a good run.
  const noResult = rows.filter(r => r.result === 'norec' && !r.off && recent(r)).sort(byTime)
    .map(r => show(r, `Started ${when(r)}. No result was saved.`));

  const next = list.map(job => ({ job, at: nextRun(job.schedule, now) })).filter(x => x.at !== null).sort((a, b) => a.at - b.at)
    .map(({ job, at }) => ({ id: job.id, name: job.name, app: job.app, who: job.who, at: toIso(at), when: whenText(at, now), text: `Next run ${whenText(at, now)}` }));

  const byApp = Object.fromEntries(ROOMS.map(room => {
    const last = good.find(r => r.app === room);
    return [room, last ? { lastRan: last.dayOnly || toIso(last.at), text: `Last ran ${when(last)}` } : { lastRan: null, text: list.some(j => j.app === room) ? 'No finished run yet' : 'No scheduled jobs' }];
  }));

  // ---- The one line for the first screen
  const nameDay = day => dayText(moment(day, 720), now);
  const days = fresh.map(r => eastern(r.at).day);
  const label = () => (days.every(d => d === days[0]) ? '' : 'since ') + nameDay(Math.min(...days));
  const least = ledger?.partial && ran.length ? 'At least ' : '';
  const groups = REASONS.map(x => ({ x, n: failures.filter(r => why(r) === x).length })).filter(g => g.n);
  const line = [
    ran.length ? `${least}${jobs(ran.length)} ran ${label()}` : `No finished runs ${since === today ? 'yet today' : nameDay(since)}`,
    ...groups.map(g => g.x.count(g.n))
  ].join(' · ');

  const stale = !known || toMs(now) - asOf > STALE_HOURS * 36e5;
  const asOfDay = known ? dayText(asOf, now) : null;
  const asOfText = known
    ? `${stale ? 'Last checked' : 'Checked'} ${asOfDay === 'today' ? '' : asOfDay + ', '}${clock(eastern(asOf).minutes)}${ledger.partial ? '. Some jobs were not read.' : ''}`
    : 'Job results have not loaded.';

  return { line, asOfText, ran, stopped, next, noResult, byApp, stale, partial: Boolean(ledger?.partial), unlisted };
}
