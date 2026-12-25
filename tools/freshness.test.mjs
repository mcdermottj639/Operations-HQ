import assert from 'node:assert';
import test from 'node:test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const assess = require('../freshness.js');

const AM = '2026-11-23T06:59:00-05:00'; // Monday
const PM = '2026-11-23T18:58:00-05:00';
// Names are only labels here. The rule reads each job's area and schedule.
const areas = [
  { id: 'investing', tasks: [
    { n: 'Morning scan', c: 'Weekdays 7:12 AM' },
    { n: 'Portfolio dashboard refresh', c: 'Mon-Fri hourly 8:35 AM-4:35 PM' },
    { n: 'Agentic executor — fresh session', c: 'Mon-Fri hourly 10:20 AM-4:20 PM' },
    { n: 'Targets copy · Mondays', c: 'Mon 8:30 AM + 12:30 PM' }
  ] },
  { id: 'delivery', tasks: [{ n: 'Morning brief', c: 'Daily 8:37 AM' }] },
  { id: 'apps', tasks: [{ n: 'Lab morning report', c: 'Daily 9:05 AM' }] }
];
const due = (now, led, list = areas) => assess(Date.parse(now), led, list).demote.map((t) => t.n);
// One job, one schedule: was it due between the snapshot and now?
const again = (c, now, led) => due(now, led, [{ id: 'investing', tasks: [{ n: 'job', c }] }]).length === 1;

test('weekday afternoon keeps the morning publish and drops pre-market OK', () => {
  const now = '2026-11-23T14:26:00-05:00';
  assert.equal(assess(Date.parse(now), AM, areas).missed, false);
  assert.deepEqual(due(now, AM), ['Morning scan', 'Portfolio dashboard refresh', 'Agentic executor — fresh session', 'Targets copy · Mondays', 'Morning brief']);
});

test('an optional evening snapshot can cover market activity', () => {
  const r = assess(Date.parse('2026-11-23T21:30:00-05:00'), PM, areas);
  assert.equal(r.missed, false);
  assert.deepEqual(r.demote, []);
});

test('evening does not require a second publish and still demotes pre-market OK', () => {
  const r = assess(Date.parse('2026-11-23T21:30:00-05:00'), AM, areas);
  assert.equal(r.missed, false);
  assert.equal(r.missedLabel, '');
  assert.ok(r.demote.some((t) => t.n.startsWith('Agentic executor')));
});

test('7:00 AM does not demote tasks that have not fired', () => {
  assert.equal(assess(Date.parse('2026-11-23T07:00:00-05:00'), AM, areas).missed, false);
  assert.deepEqual(due('2026-11-23T07:00:00-05:00', AM), []);
});

test('7:20 AM demotes the scan only', () => {
  assert.equal(assess(Date.parse('2026-11-23T07:20:00-05:00'), AM, areas).missed, false);
  assert.deepEqual(due('2026-11-23T07:20:00-05:00', AM), ['Morning scan']);
});

test('Saturday does not apply the market rule', () => {
  const r = assess(Date.parse('2026-11-21T15:00:00-05:00'), '2026-11-21T06:59:00-05:00', areas);
  assert.equal(r.missed, false);
  assert.deepEqual(r.demote, []);
});

test('before 7:10 either snapshot since yesterday’s morning sync counts', () => {
  assert.equal(assess(Date.parse('2026-11-24T06:00:00-05:00'), '2026-11-23T18:55:00-05:00').missed, false);
  assert.equal(assess(Date.parse('2026-11-24T06:00:00-05:00'), AM).missed, false);
});

test('Tuesday does not demote the Monday-only copy', () => {
  const names = due('2026-11-24T09:00:00-05:00', '2026-11-24T06:59:00-05:00');
  assert.equal(names.includes('Targets copy · Mondays'), false);
  assert.equal(names.includes('Portfolio dashboard refresh'), true);
});

test('a snapshot after the first fire is still proof of that fire', () => {
  assert.deepEqual(due('2026-11-23T14:26:00-05:00', '2026-11-23T11:05:00-05:00'), []);
});

// The rows the ledger held on these days, with their real names and schedules.
test('renamed and new jobs are covered without anyone updating a list', () => {
  const dec24 = [{ id: 'investing', tasks: [
    { n: 'Apex picks vs rejects watch', c: 'Tue 9:17 AM' },
    { n: 'Portfolio LAB score', c: 'Mon-Fri 4:52 PM' },
    { n: 'Agentic research watchdog · Wed', c: 'Wed 6:41 AM' },
    { n: 'Apex daily scan · Mon Tue Thu Fri', c: 'Mon/Tue/Thu/Fri 7:52 AM' },
    { n: 'Apex watchdog', c: 'Mon-Fri 8:24 AM' },
    { n: 'Apex weekly list · Wed', c: 'Wed 7:52 AM' },
    { n: 'Agentic executor — fresh session', c: 'Mon-Fri hourly 10:20 AM-4:20 PM' }
  ] }];
  assert.deepEqual(due('2026-12-24T15:50:00-05:00', '2026-12-24T07:04:00-05:00', dec24),
    ['Apex daily scan · Mon Tue Thu Fri', 'Apex watchdog', 'Agentic executor — fresh session']);
  // On Dec 21 this job failed at 7:52 AM while the page went on saying it ran OK.
  assert.equal(again('Mon 7:52 AM', '2026-12-21T07:52:00-05:00', '2026-12-21T07:02:00-05:00'), true);
});

test('midnight does not turn an unread run back into OK', () => {
  const led = '2026-12-21T07:02:00-05:00'; // Monday
  assert.equal(again('Mon 7:52 AM', '2026-12-21T23:59:00-05:00', led), true);
  assert.equal(again('Mon 7:52 AM', '2026-12-22T00:01:00-05:00', led), true);
  assert.equal(again('Mon-Fri 4:52 PM', '2026-12-26T06:00:00-05:00', '2026-12-25T07:02:00-05:00'), true); // Friday's run, read on Saturday
  assert.equal(again('Tue 9:17 AM', '2026-12-22T07:00:00-05:00', led), false);
});

test('only the areas whose results expire the same day are held to this', () => {
  assert.equal(due('2026-11-23T14:26:00-05:00', AM).includes('Lab morning report'), false);
});

test('every way the ledger has worded a market schedule is read', () => {
  const led = '2026-12-14T00:05:00-05:00'; // Monday, just after midnight
  // [schedule, day of the first run that week, its time]
  for (const [c, day, time] of [
    ['Tue 9:17 AM', 15, '09:17'], ['Wed 2:02 AM', 16, '02:02'], ['Mon 7:52 AM', 14, '07:52'], ['Mon-Fri 5:40 AM', 14, '05:40'],
    ['Weekdays 4:52 PM', 14, '16:52'], ['Tue-Fri 7:52 AM', 15, '07:52'], ['Tue–Fri 7:12 AM', 15, '07:12'],
    ['Mon/Tue/Thu/Fri 7:52 AM', 14, '07:52'], ['Thu, Fri 12:30 PM', 17, '12:30'], ['Mondays 8:30 AM', 14, '08:30'],
    ['Mon-Fri hourly 10:20 AM-4:20 PM', 14, '10:20'], ['Weekdays hourly 8:35 AM–4:35 PM', 14, '08:35'],
    ['Weekdays hourly:20, 10:20 AM–4:20 PM', 14, '10:20'], ['Mon 8:30 AM + 12:30 PM', 14, '08:30'],
    ['5:47 AM, 1:47 PM, 9:47 PM, Nov 25 to 29', 14, '05:47'], ['Daily 8 AM', 14, '08:00'],
    ['Wed 7:52 AM (moved from Mon 6:00 AM)', 16, '07:52'], ['Fri 6:10 AM, month of June', 18, '06:10']
  ]) {
    const at = Date.parse(`2026-12-${day}T${time}:00-05:00`);
    const seen = (ms) => assess(ms, led, [{ id: 'investing', tasks: [{ n: 'job', c }] }]).demote.length;
    assert.equal(seen(at - 60000), 0, c + ' is not due yet');
    assert.equal(seen(at), 1, c + ' is due');
  }
});

test('a schedule nobody can read never keeps an old OK on a weekday', () => {
  for (const c of ['CRON_TZ=America/New_York 20 10-16 1-5', 'UTC cron 45', 'Tue–Fri', '', undefined]) {
    assert.equal(again(c, '2026-12-21T07:30:00-05:00', '2026-12-21T07:02:00-05:00'), true, String(c));
    assert.equal(again(c, '2026-12-20T15:00:00-05:00', '2026-12-20T07:02:00-05:00'), false, String(c) + ' on a Sunday');
  }
});

test('the next update follows the refresh schedule', () => {
  const next = (c, now) => assess.next(c, Date.parse(now));
  const twice = 'Daily 7:10 AM, 7:10 PM';
  assert.equal(next(twice, '2026-12-24T07:09:00-05:00'), '7:10 AM');
  assert.equal(next(twice, '2026-12-24T07:10:00-05:00'), '7:10 PM');
  assert.equal(next(twice, '2026-12-24T19:10:00-05:00'), '7:10 AM');
  assert.equal(next('Daily 7:10 AM and 7:10 PM', '2026-12-24T15:50:00-05:00'), '7:10 PM');
  assert.equal(next('Daily 7:10 AM', '2026-12-24T15:50:00-05:00'), '7:10 AM');
  for (const c of ['Mon 7:10 AM', 'UTC cron 45', undefined]) assert.equal(next(c, '2026-12-24T15:50:00-05:00'), null);
});

test('7:10 AM cutoff requires the current 6:55 AM source, including weekends', () => {
  const led='2026-11-27T06:55:00-05:00';
  assert.equal(assess(Date.parse('2026-11-28T07:09:59-05:00'), led).missed, false);
  const publish=Date.parse('2026-11-28T07:10:00-05:00');
  assert.equal(assess(publish, led).missedLabel, '7:10 AM');
  assert.equal(assess(publish, '2026-11-28T06:54:59-05:00').missed, true);
  assert.equal(assess(publish, '2026-11-28T06:55:00-05:00').missed, false);
});

test('Eastern day cutoffs hold across spring and autumn clock changes', () => {
  for (const [now, prior] of [
    ['2026-03-08T07:09:00-04:00', '2026-03-07T06:55:00-05:00'],
    ['2026-11-01T07:09:00-05:00', '2026-10-31T06:55:00-04:00']
  ]) {
    assert.equal(assess(Date.parse(now), prior).missed, false);
    assert.equal(assess(Date.parse(now)+60000, prior).missed, true);
  }
});

test('invalid, future and old timestamps cannot count as fresh', () => {
  for (const stamp of ['bad', '2026-11-24T12:01:00-05:00', AM])
    assert.equal(assess(Date.parse('2026-11-24T12:00:00-05:00'), stamp).missed, true);
});
