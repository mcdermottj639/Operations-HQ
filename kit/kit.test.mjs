// node --test kit/
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CARDS, CHATGPT_RUNS, LEDGER, NOW, TESTS, WAITING, allApps, github } from './fixtures/dec23.mjs';
import { closeShipped, leadCard } from './close-stale.mjs';
import { jobsToday, nextRun, readLedger } from './jobs-today.mjs';
import { compare, liveVersions, versionInFile } from './live-versions.mjs';
import { render } from './make-demo.mjs';
import { APPS, ROOMS, clock, eastern, findApp, plain, whenText } from './shared.mjs';
import { waitingOnJack } from './waiting.mjs';

const folder = fileURLToPath(new URL('.', import.meta.url));
const roster = JSON.parse(readFileSync(`${folder}roster.json`, 'utf8'));
const PR = String.fromCharCode(35); // the number sign, so no pull request number is written in this folder
const et = s => new Date(s).toISOString();
const live = () => liveVersions(allApps());
const today = (ledger = LEDGER, now = NOW, runs = CHATGPT_RUNS) => jobsToday(ledger, roster, now, runs);
const words = value => JSON.stringify(value);

// A tiny main branch: newest first, each commit one minute older than the last.
const T0 = Date.parse('2026-12-23T20:00:00Z');
const stamp = i => new Date(T0 - i * 6e4).toISOString().replace('.000Z', 'Z');
const sha = i => (0xabc0000 + i).toString(16).padEnd(40, '0');
const branch = titles => titles.map((message, i) => ({ sha: sha(i), parents: [{ sha: sha(i + 1) }], commit: { message, committer: { date: stamp(i) } } }));
const run = (i, conclusion = 'success', more) => ({
  name: 'pages build and deployment', head_branch: 'main', head_sha: sha(i), status: conclusion ? 'completed' : 'in_progress', conclusion,
  created_at: stamp(i), updated_at: stamp(i), head_commit: { message: '' }, ...more
});
const one = (app, titles, runs = [run(0)], more) => liveVersions([{ app, commits: branch(titles), runs: { workflow_runs: runs }, ...more }])[0];

// ---- Live versions
test('today’s data gives the eight live versions with one plain line each', () => {
  assert.deepEqual(live().map(r => [r.app, r.liveVersion, r.liveTitle, r.state]), [
    ['Caddie HQ', 'v321', 'Show the GOLF+ season rank on Today and the GOLF+ screen', 'live'],
    ['Sports Hub', 'v399', 'Today no longer opens on the Eagles, plus record browsing and watchlist filters', 'live'],
    ['Portfolio', 'v335', 'Compare covered calls with holding and correct expiry metrics', 'live'],
    ['Card Vault', 'v79', 'Open in Full, compare the scan with history and try offers locally', 'live'],
    ['CFP Study Lab', 'v2.122.0', 'Full view, interactive reader and cheat sheets', 'live'],
    ['Spatial HQ', 'v2.4.4', 'Market wall: entry-zone tag at full size; clearer footer and desk line', 'live'],
    ['League History', 'v148', 'Start personal storyline headings with the story', 'live'],
    ['Family Survivor', 'v95', 'Share card names every standout winner', 'live']
  ]);
  assert.deepEqual(live().filter(r => r.shared).map(r => r.key), ['league', 'survivor']);
  assert.deepEqual(live().map(r => r.liveUrl.split('/').at(-2)), ['Golf', 'Sports-Hub', 'portfolio-dashboard', 'Ebay', 'CFP-Study-Lab', 'Oculus', 'League-History', 'family-survivor']);
});

test('live time is when the publish finished, even when a later commit carried it', () => {
  const [caddie, sports, portfolio] = live();
  assert.deepEqual([caddie, sports, portfolio].map(r => whenText(r.liveAt, NOW)), ['today, 1:00 PM', 'today, 12:50 PM', 'today, 1:43 PM']);
  // Portfolio v335's own publish was cancelled. The next commit put it online.
  const own = github('portfolio').runs.workflow_runs.filter(r => r.head_sha === portfolio.liveCommit && r.name === 'pages build and deployment');
  assert.deepEqual(own.map(r => r.conclusion), ['cancelled']);
});

test('a new release shows as on its way until it is online', () => {
  const titles = [`Portfolio v337 · Move the weekly list to Wednesday (${PR}9)`, 'data: snapshot', 'Options v335 candidate · Compare covered calls'];
  const before = one('portfolio', titles, [run(0, null), run(2)]);
  assert.deepEqual([before.liveVersion, before.liveTitle, before.state, before.reason], ['v335', 'Compare covered calls', 'deploying', 'v337 is on its way.']);
  assert.deepEqual(before.next, { version: 'v337', title: 'Move the weekly list to Wednesday', failed: false });
  const failed = one('portfolio', titles, [run(0, 'failure'), run(2)]);
  assert.deepEqual([failed.liveVersion, failed.state, failed.reason], ['v335', 'deploying', 'v337 did not publish. The last try failed.']);
  const cancelled = one('portfolio', titles, [run(0, 'cancelled'), run(2)]);
  assert.deepEqual([cancelled.liveVersion, cancelled.state, cancelled.next.failed], ['v335', 'deploying', false]);
  const after = one('portfolio', titles, [run(0), run(2)]);
  assert.deepEqual([after.liveVersion, after.state, after.next], ['v337', 'live', null]);
  // Only publishing counts. Green tests do not put anything online.
  assert.equal(one('portfolio', titles, [run(0, 'success', { name: 'Producer tests' }), run(2)]).liveVersion, 'v335');
});

test('each app counts its own way of publishing', () => {
  const caddie = one('caddie', ['v321 · Rank'], [run(0, 'success', { name: 'Publish Caddie HQ to gh-pages' })]);
  assert.equal(caddie.liveVersion, 'v321');
  // Spatial HQ publishes from another branch. Its runs name the commit from main.
  const spatial = message => one('spatial', ['Log morning run', 'Bigger text (2.4.5)', 'Tag at full size (2.4.4)'],
    [run(9, 'success', { head_branch: 'gh-pages', head_commit: { message } })]);
  assert.equal(spatial(`Deploy production: root main@${sha(2).slice(0, 7)}`).liveVersion, 'v2.4.4');
  assert.equal(spatial(`Deploy production: root main@${sha(0).slice(0, 7)}`).liveVersion, 'v2.4.5');
  assert.equal(spatial(`Deploy lab: /lab/ realism@${sha(0).slice(0, 7)}`).liveVersion, null);
});

test('every way these repos write a version is read, and the line stays plain', () => {
  const read = (app, title) => { const r = one(app, [title]); return [r.liveVersion, r.liveTitle]; };
  for (const [app, title, version, line] of [
    ['caddie', `v321 · Show the rank (${PR}131)`, 'v321', 'Show the rank'],
    ['caddie', 'Play Links v319 · Longer strokes', 'v319', 'Longer strokes'],
    ['caddie', `Restore club comparisons in Today (v307) (${PR}116)`, 'v307', 'Restore club comparisons in Today'],
    ['caddie', 'Caddie HQ v294 (links): sunlit trees', 'v294', 'Sunlit trees'],
    ['caddie', 'v304 • GOLF+ Putting', 'v304', 'GOLF+ Putting'],
    ['caddie', 'Release v289 played course expansion', 'v289', 'Played course expansion'],
    ['portfolio', 'Options v335 candidate · Compare calls', 'v335', 'Compare calls'],
    ['portfolio', 'v315-v316: Rules card cleanup', 'v316', 'Rules card cleanup'],
    ['sports', 'v391: iPhone Duo Book button', 'v391', 'iPhone Duo Book button'],
    ['sports', 'Standings on the Red Sox tab — v115', 'v115', 'Standings on the Red Sox tab'],
    ['cards', `Count only moves of ten or more (MIN_MOVE), v75 (${PR}136)`, 'v75', 'Count only moves of ten or more'],
    ['cards', 'Fix rapid card switching; release v71', 'v71', 'Fix rapid card switching'],
    ['cfp', `Merge pull request ${PR}15 from someone/ship/search-v2.120.1\n\nv2.120.1: ship search lab`, 'v2.120.1', 'Ship search lab'],
    ['cfp', 'Merge: v2.116.0 FP513 exam review deck', 'v2.116.0', 'FP513 exam review deck'],
    ['spatial', 'Research desk: all text at 1.5 degrees (2.4.3)', 'v2.4.3', 'Research desk: all text at 1.5 degrees'],
    ['spatial', 'Skyline 2.4 • Pair related screens', 'v2.4', 'Pair related screens']
  ]) assert.deepEqual(read(app, title), [version, line], title);
});

test('data commits, notes, side work and other version numbers are never a release', () => {
  for (const title of [
    'data: snapshot Dec 23 2026, 1:42 PM ET', 'data: Apex v2.9 paper research Wed Dec 23', 'Refresh Matchup Lab data from ESPN',
    'Record v289 course completion commit', 'Fix v276 queue metadata encoding', 'docs: mark the entries v215/v216 invalidated',
    'CLAUDE.md: v68 live note', 'Merge main (v500); renumber to v501', 'Retry queued Pages deployment for v488', 'Add data/apex-live-v29.json checks'
  ]) assert.equal(one('portfolio', [title, 'Portfolio v335 · Compare calls']).liveVersion, 'v335', title);
  // A feature with a small version of its own does not beat the app's.
  assert.equal(one('portfolio', ['Analyze v2: eight answers', 'Portfolio v335 · Compare calls']).liveVersion, 'v335');
});

test('side branches do not count, and a silent merge passes on what it brought in', () => {
  const [main, side, old] = [sha(0), sha(1), sha(2)];
  const at = i => ({ committer: { date: stamp(i) } });
  const commits = title => [
    { sha: main, parents: [{ sha: old }, { sha: side }], commit: { message: title, ...at(0) } },
    { sha: side, parents: [{ sha: old }], commit: { message: 'v322 · New sounds', ...at(1) } },
    { sha: old, parents: [{ sha: sha(3) }], commit: { message: 'v321 · Rank', ...at(2) } }
  ];
  const read = title => liveVersions([{ app: 'caddie', commits: commits(title), runs: [run(0)] }])[0];
  assert.deepEqual([read('Merge claude/sounds into main').liveVersion, read('Merge claude/sounds into main').liveTitle], ['v322', 'New sounds']);
  assert.equal(read('v323 · Both').liveVersion, 'v323');
  assert.deepEqual(read('v323 · Both').main.map(c => c.sha), [main, old]);
});

test('a rolled back release stays live until the rollback is online', () => {
  const titles = [`Revert "Portfolio v337 · Weekly list (${PR}9)" (${PR}10)`, `Portfolio v337 · Weekly list (${PR}9)`, 'Portfolio v335 · Compare calls'];
  const pending = one('portfolio', titles, [run(0, null), run(1), run(2)]);
  assert.deepEqual([pending.liveVersion, pending.state, pending.next.version], ['v337', 'deploying', 'v335']);
  assert.deepEqual([one('portfolio', titles, [run(0), run(1), run(2)]).liveVersion], ['v335']);
  assert.equal(one('portfolio', [`Reapply "Portfolio v337 · Weekly list (${PR}9)"`, ...titles]).liveVersion, 'v337');
});

test('without a version in the titles, the version file answers', () => {
  for (const [app, text, version] of [
    ['caddie', 'const CACHE = \'caddiehq-v321\';', '321'], ['portfolio', 'const CACHE_VERSION = \'pf-v335\';', '335'],
    ['sports', '<link href="styles.css?v=399" /><link href="desk.css?v=399" /><img src="x.png?v=12">', '399'],
    ['cards', 'var CACHE = "card-vault-v79";', '79'], ['cfp', 'const VERSION = \'v2.122.0\';', '2.122.0'], ['spatial', 'const BUILD_BASE = \'2.4.4\';', '2.4.4'],
    ['portfolio', 'const VERSION = \'v2.9\';', null], ['sports', '<html>no version</html>', null]
  ]) assert.equal(versionInFile(app, text), version, app);

  const versionText = 'const CACHE_VERSION = \'pf-v335\';';
  const plainTitles = ['data: snapshot', 'data: snapshot'];
  const found = one('portfolio', plainTitles, [run(0)], { versionText });
  assert.deepEqual([found.liveVersion, found.liveTitle, found.liveAt, found.state], ['v335', null, null, 'live']);
  // The last answer still knows the title and the date.
  const previous = { liveVersion: 'v335', liveTitle: 'Compare calls', liveAt: '2026-12-23T18:43:21Z', liveCommit: 'dd2e1a5' };
  const kept = one('portfolio', plainTitles, [run(0, null), run(1)], { versionText, previous });
  assert.deepEqual([kept.liveVersion, kept.liveTitle, kept.liveAt, kept.state, kept.reason], ['v335', 'Compare calls', previous.liveAt, 'live', null]);
  // A release that forgot its number: the code is ahead of every title.
  const forgot = ['Faster charts', 'Portfolio v335 · Compare calls'];
  assert.deepEqual([one('portfolio', forgot, [run(0)], { versionText: '\nconst CACHE_VERSION = \'pf-v336\';' }).liveVersion], ['v336']);
  const soon = one('portfolio', forgot, [run(0, null), run(1)], { versionText: 'const CACHE_VERSION = \'pf-v336\';' });
  assert.deepEqual([soon.liveVersion, soon.state, soon.next.version], ['v335', 'deploying', 'v336']);
  // A file read from the real app settles it without any runs.
  assert.equal(one('spatial', ['Tag at full size (2.4.4)'], [], { siteText: 'const BUILD_BASE = \'2.4.4\';' }).liveVersion, 'v2.4.4');
});

test('trimmed answers still work', () => {
  const [full] = liveVersions([github('caddie')]);
  const { commits, runs } = github('caddie');
  const bare = liveVersions([{ app: 'caddie', commits: commits.map(({ sha, commit }) => ({ sha, commit })), runs: runs.workflow_runs }])[0];
  assert.deepEqual([bare.liveVersion, bare.liveTitle, bare.liveAt], [full.liveVersion, full.liveTitle, full.liveAt]);
});

test('it never guesses: null and a reason, or the last known answer', () => {
  const previous = { liveVersion: 'v335', liveTitle: 'Compare calls', liveAt: '2026-12-23T18:43:21Z' };
  const none = one('portfolio', ['Portfolio v335 · Compare calls'], []);
  assert.deepEqual([none.liveVersion, none.state, none.reason], [null, 'unknown', 'No finished publish in the runs that were passed in.']);
  const untitled = one('portfolio', ['data: snapshot']);
  assert.deepEqual([untitled.liveVersion, untitled.state], [null, 'unknown']);
  assert.match(untitled.reason, /No version in the last 1 changes/);
  // GitHub answers with an object, not a list, when its hourly limit is reached.
  const limited = extra => liveVersions([{ app: 'portfolio', commits: { message: 'API rate limit exceeded' }, runs: { message: 'API rate limit exceeded' }, ...extra }])[0];
  assert.deepEqual([limited().liveVersion, limited().reason], [null, 'GitHub sent no list of changes.']);
  assert.deepEqual([limited({ previous }).liveVersion, limited({ previous }).liveTitle], ['v335', 'Compare calls']);
  assert.equal(liveVersions([{ app: 'Warroom', commits: [], runs: [] }])[0].liveVersion, null);
  // The first good publish is older than the runs in view, so the merge time is used instead.
  const old = one('portfolio', ['data: snapshot', 'data: snapshot', 'Portfolio v335 · Compare calls'], [run(0)]);
  assert.equal(old.liveAt, stamp(2));
});

// ---- Test copy against the real app
test('the test copy is judged by what it is built on, never by its number', () => {
  const results = Object.fromEntries(live().map(r => [r.key, compare(r, TESTS[r.key])]));
  assert.equal(results.portfolio.result, 'test is behind the real app'); // v336 against v335
  assert.equal(results.portfolio.why, 'It was built on v334. The real app is v335.');
  assert.equal(results.caddie.result, 'test is newer');
  assert.equal(results.caddie.line, 'Test adds: New Play Links strike and cup sounds');
  assert.equal(results.sports.line, 'Test has changes that are not live yet');

  const portfolio = live()[2];
  const same = compare(portfolio, { version: 'v335', base: 'e44cf83' }); // a data commit after the release
  assert.deepEqual([same.result, same.line], ['same', null]);
  assert.equal(compare(portfolio, { version: 'v336', base: 'dd2e1a5' }).result, 'test is newer');
  assert.equal(compare(portfolio, { version: 'v336', base: '15c4ab5' }).result, null); // not a commit on main
  assert.equal(compare(portfolio, { version: 'v336' }).result, null);
});

test('GitHub’s own comparison fills in the base', () => {
  const caddie = live()[0];
  const answer = (base, ahead) => ({ version: 'v321', github: { merge_base_commit: { sha: base }, ahead_by: ahead } });
  assert.equal(compare(caddie, answer(caddie.liveCommit, 12)).result, 'test is newer');
  assert.equal(compare(caddie, answer(caddie.liveCommit, 0)).result, 'same');
  assert.equal(compare(caddie, answer('f'.repeat(40), 3)).result, 'test is behind the real app'); // older than the list
  assert.equal(compare(caddie, { version: 'v321', github: { message: 'Not Found' } }).result, null);
});

// ---- Jobs
test('today’s line, groups and rooms', () => {
  const r = today();
  assert.equal(r.line, '13 jobs ran today · 15 stopped at the usage limit');
  assert.equal(r.asOfText, 'Checked 7:02 AM');
  assert.deepEqual([r.ran.length, r.stopped.length, r.next.length, r.stale, r.partial, r.unlisted], [13, 15, 27, false, false, []]);
  assert.deepEqual(Object.keys(r.byApp), ROOMS);
  assert.deepEqual(Object.values(r.byApp).map(x => x.text), [
    'Last ran today, 4:49 AM', 'Last ran today, 6:23 AM', 'Last ran today, 6:41 AM', 'Last ran Dec 12, 9:05 AM',
    'Last ran today, 1:13 AM', 'Last ran today, 3:34 AM', 'No scheduled jobs', 'No scheduled jobs', 'Last ran today, 6:12 AM'
  ]);
  assert.doesNotMatch(words(r), /unconfirmed|unverified|unknown|invalid|undefined|NaN/i);
});

test('a job that failed yesterday says yesterday, and says when it tries again', () => {
  const stopped = Object.fromEntries(today().stopped.map(j => [j.name, j]));
  const score = stopped['Portfolio test score']; // due 4:52 PM, not since
  assert.deepEqual([score.text, score.again], ['Stopped yesterday, 4:52 PM, at the usage limit', 'Next try today, 4:52 PM.']);
  const refresh = stopped['Test copy refresh']; // due 7:37 AM, after the 7:02 AM check
  assert.deepEqual([refresh.text, refresh.again], ['Stopped yesterday, 7:37 AM, at the usage limit', 'Was due again today, 7:37 AM. The next check will show it.']);
  assert.equal(stopped['Apex weekly list'].text, 'Stopped Dec 21, 7:52 AM, at the usage limit');
  assert.ok(!Object.values(stopped).some(j => /Stopped today/.test(j.text)));
});

test('a run with no saved result is listed on its own and never counted as good', () => {
  const r = today();
  assert.deepEqual(r.noResult.map(j => [j.name, j.text]), [['Job status check', 'Started today, 6:55 AM. No result was saved.']]);
  assert.ok(!r.ran.some(j => j.name === 'Job status check'));
});

test('an old check is dated, not hidden', () => {
  assert.deepEqual([today(LEDGER, et('2026-12-23T21:01:00-05:00')).stale, today(LEDGER, et('2026-12-23T21:03:00-05:00')).stale], [false, true]);
  const evening = today(LEDGER, '2026-12-23T21:30:00-05:00');
  assert.deepEqual([evening.asOfText, evening.line], ['Last checked 7:02 AM', '13 jobs ran today · 15 stopped at the usage limit']);
  const nextDay = today(LEDGER, '2026-12-24T08:00:00-05:00', []);
  assert.deepEqual([nextDay.asOfText, nextDay.line], ['Last checked yesterday, 7:02 AM', '8 jobs ran yesterday · 15 stopped at the usage limit']);
  const later = today(LEDGER, '2026-12-26T08:00:00-05:00', []);
  assert.deepEqual([later.asOfText, later.line], ['Last checked Dec 23, 7:02 AM', '8 jobs ran Dec 23 · 15 stopped at the usage limit']);
});

test('just after midnight, last night still counts and today has begun', () => {
  const ledger = { ...LEDGER, asOfISO: '2026-12-23T18:57:00-05:00' };
  const midnight = '2026-12-24T00:20:00-05:00';
  assert.equal(today(ledger, midnight, []).line, '8 jobs ran yesterday · 15 stopped at the usage limit');
  const both = today(ledger, midnight, [{ name: 'HQ builder', app: 'HQ', at: '2026-12-24T00:11:00-05:00' }]);
  assert.equal(both.line, '9 jobs ran since yesterday · 15 stopped at the usage limit');
  assert.equal(both.next[0].when, 'today, 1:13 AM');
});

test('a partial ledger says so', () => {
  const r = today({ ...LEDGER, partial: true });
  assert.equal(r.line, 'At least 13 jobs ran today · 15 stopped at the usage limit');
  assert.equal(r.asOfText, 'Checked 7:02 AM. Some jobs were not read.');
  assert.equal(r.partial, true);
});

test('reasons are grouped in plain words', () => {
  const fail = (n, r) => ({ n, c: 'Daily', l: 'Dec 23 6:00 AM', s: 'fail', v: 'no', ...(r && { r }) });
  const ledger = { asOfISO: LEDGER.asOfISO, areas: [{ id: 'apps', name: 'App health', tasks: [fail('App fixer', 'usage limit reached'), fail('Check', 'timed out'), fail('Design upgrades'), fail('Something new', 'cancelled')] }] };
  const r = today(ledger, NOW, []);
  assert.equal(r.line, 'No finished runs yet today · 1 stopped at the usage limit · 1 ran out of time · 1 was cancelled · 1 stopped with an error');
  assert.equal(r.stopped[0].text, 'Stopped today, 6:00 AM, at the usage limit');
  // A job the roster does not know is still shown, under the name the feed gives it.
  assert.deepEqual(r.unlisted, ['App health: Something new']);
  assert.ok(r.stopped.some(j => j.name === 'Something new' && j.app === 'HQ operations'));
});

test('missing or broken times are left out quietly', () => {
  assert.equal(today(null, NOW, []).asOfText, 'Job results have not loaded.');
  assert.equal(today({ areas: LEDGER.areas }, NOW, []).line, 'No finished runs yet today · 15 stopped at the usage limit');
  const r = today(LEDGER, NOW, [{ name: 'HQ builder', app: 'HQ operations', at: 'this morning' }, { name: 'Analyze reviewer', app: 'Analyze', at: undefined }]);
  assert.equal(r.line, '8 jobs ran today · 15 stopped at the usage limit');
});

test('a job that was switched off keeps today’s run but is not next, and an ended job is not stopped', () => {
  const r = today();
  assert.ok(r.ran.some(j => j.name === 'Market Check refresh'));
  assert.ok(!r.next.some(j => j.name === 'Market Check refresh'));
  const failed = LEDGER.areas.map(a => ({ ...a, tasks: a.tasks.map(t => ['Market Check refresh', 'Spatial HQ daily realism pass'].includes(t.n) ? { ...t, s: 'fail', r: 'usage limit reached' } : t) }));
  const after = today({ ...LEDGER, areas: failed }, '2026-12-25T08:00:00-05:00', []);
  assert.equal(after.stopped.length, 15);
});

test('the feed has no year, so December seen from January is last year', () => {
  const ledger = { asOfISO: '2027-01-01T07:02:00-05:00', areas: [{ id: 'apps', name: 'App health', tasks: [{ n: 'Check', c: 'Daily 11:40 PM', l: 'Dec 31 11:40 PM', s: 'ok', v: 'no' }] }] };
  const r = today(ledger, '2027-01-01T09:00:00-05:00', []);
  assert.deepEqual([r.byApp['HQ operations'].text, r.byApp['HQ operations'].lastRan], ['Last ran yesterday, 11:40 PM', '2027-01-01T04:40:00Z']);
  assert.equal(r.line, 'No finished runs yet today');
});

// ---- Schedules
const schedule = id => roster.jobs.find(j => j.id === id).schedule;
const nextIn = (id, after) => { const at = nextRun(schedule(id), after); return at && whenText(at, after); };

test('next runs cross nights, weekends, start days and end days', () => {
  assert.equal(nextIn('portfolio-refresh', '2026-12-23T14:45:00-05:00'), 'today, 3:35 PM');
  assert.equal(nextIn('portfolio-refresh', '2026-12-24T16:35:00-05:00'), 'tomorrow, 8:35 AM');
  assert.equal(nextIn('portfolio-refresh', '2026-12-25T16:36:00-05:00'), 'Dec 28, 8:35 AM'); // Friday to Monday
  assert.equal(nextIn('cfp-study-builder', '2026-12-31T23:50:00-05:00'), 'tomorrow, 1:13 AM');
  assert.equal(nextIn('apex-weekly-list', NOW), 'Dec 30, 7:52 AM');
  assert.equal(nextIn('apex-daily-scan', NOW), 'tomorrow, 7:52 AM');
  assert.equal(nextIn('apex-daily-scan', '2026-12-29T08:00:00-05:00'), 'Dec 31, 7:52 AM'); // Wednesday is the weekly list
  assert.equal(nextIn('spatial-builder', NOW), 'tomorrow, 3:34 AM');
  assert.equal(nextIn('spatial-builder', '2026-12-24T03:34:00-05:00'), null); // ended
  assert.equal(nextIn('design-upgrades', NOW), 'Jan 3, 6:47 PM'); // Dec 27 is an even week
});

test('clock changes do not move a job or lose it', () => {
  const at = (id, after) => new Date(nextRun(schedule(id), after)).toISOString();
  // Spring: 2:00 AM does not exist on March 14, 2027, so that night's run is 3:00 AM.
  assert.equal(at('analyze-builder', '2027-03-13T12:00:00-05:00'), '2027-03-14T07:00:00.000Z');
  assert.equal(at('analyze-builder', '2027-03-14T12:00:00-04:00'), '2027-03-15T06:00:00.000Z');
  assert.equal(at('morning-lab-report', '2027-03-13T12:00:00-05:00'), '2027-03-14T13:05:00.000Z');
  // Autumn: 1:13 AM happens twice on November 7, 2027. It runs once, the first time.
  assert.equal(at('cfp-study-builder', '2027-11-06T12:00:00-04:00'), '2027-11-07T05:13:00.000Z');
  assert.equal(at('cfp-study-builder', '2027-11-07T05:13:00Z'), '2027-11-08T06:13:00.000Z');
});

// ---- Roster
test('every roster row is complete, plain and matched to the feed', () => {
  const feed = new Set(LEDGER.areas.flatMap(a => a.tasks.map(t => `${a.name} / ${t.n}`)));
  const listed = [...roster.jobs, ...roster.off].filter(j => j.feed).map(j => `${j.area} / ${j.feed}`);
  assert.deepEqual([...feed].filter(n => !listed.includes(n)), []);
  assert.deepEqual(listed.filter(n => !feed.has(n)), []);
  assert.deepEqual([roster.jobs.length, new Set(roster.jobs.map(j => j.id)).size, new Set(roster.jobs.map(j => j.name)).size], [28, 28, 28]);
  for (const j of roster.jobs) {
    assert.ok(j.name.split(' ').length <= 3, `name: ${j.name}`);
    assert.ok(j.does.split(' ').length <= 12 && /^[A-Z].*\.$/.test(j.does) && !/\. /.test(j.does), `does: ${j.does}`);
    assert.ok(ROOMS.includes(j.app), j.app);
    assert.ok(j.who === 'Claude' ? ['Opus', 'Fable'].includes(j.model) : j.who === 'Duet' && j.model === null, j.id);
    if (!j.schedule) continue;
    assert.equal(j.schedule.timeZone, 'America/New_York');
    const times = j.schedule.hourly ? [j.schedule.hourly.from, j.schedule.hourly.to] : j.schedule.times;
    const said = times.map(t => clock(+t.slice(0, 2) * 60 + +t.slice(3)));
    assert.deepEqual(j.scheduleText.match(/\d{1,2}:\d\d [AP]M/g), said, j.id);
    const days = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
    const text = j.scheduleText;
    const named = Object.keys(days).filter(d => text.includes(days[d]));
    const spoken = /^Every (night|morning|day)/.test(text) ? Object.keys(days) : /^Weekdays/.test(text) ? ['mon', 'tue', 'wed', 'thu', 'fri'] : named;
    assert.deepEqual([...j.schedule.days].sort(), spoken.sort(), j.id);
  }
});

// ---- Waiting on Jack
test('one list, no repeats, a true total', () => {
  const r = waitingOnJack(WAITING, live(), CARDS);
  assert.equal(r.total, 3);
  assert.deepEqual(r.items.map(i => [i.ask, i.app, i.test, i.from]), [
    ['Listen to the new Play Links sounds', 'Caddie HQ', 'caddie/links', ['desk', 'note']],
    ['Analyze controls fit on one row', 'Portfolio', 'portfolio/analyze', ['review']],
    ['Can Claude change how late prices are recorded?', 'Portfolio', 'portfolio/analyze', ['permission']]
  ]);
  assert.ok(r.items.every(i => i.looksGood && i.needsWork && i.url.startsWith('https://')));
  assert.deepEqual(r.dropped.map(d => d.why), ['only status', 'only status', 'with the team', 'with the team']);
});

test('live, answered and team items drop off, and nothing else does', () => {
  const review = more => ({ source: 'review', id: 'x', app: 'Sports Hub', ask: 'Pick any game on Today', ...more });
  const why = (item, cards = CARDS) => waitingOnJack([item], live(), cards).dropped[0]?.why ?? 'kept';
  assert.equal(why(review({ build: '5555eeee3999' })), 'already live in v399');
  assert.equal(why(review({ version: 'v399' })), 'already live in v399');
  assert.equal(why(review({ version: 'v400' })), 'kept');
  assert.equal(why(review({ build: 'ffff00001111' })), 'kept');
  assert.equal(why(review({ done: true })), 'already answered');
  assert.equal(why(review({ owner: 'Claude' })), 'with the team');
  assert.equal(why(review({ kind: 'status' })), 'only status');
  // A note written on v399 is not answered by v399 being live. Its own id has to have shipped.
  const note = { source: 'note', id: 'note-9', app: 'Sports Hub', state: 'Needs your OK', text: 'Try the new filters.', version: 'v399' };
  assert.equal(why(note), 'kept');
  assert.equal(why(note, [{ app: 'Sports Hub', state: 'Live', version: 'v399', note: 'note-9', at: NOW }]), 'already live in v399');
});

test('different questions about one build stay apart, one build is reviewed once', () => {
  const base = { app: 'Caddie HQ', build: 'aaaa1111bbbb' };
  const two = waitingOnJack([{ ...base, source: 'desk', id: 1, ask: 'Listen to a drive' }, { ...base, source: 'desk', id: 2, ask: 'Read a long putt' }]);
  assert.equal(two.total, 2);
  const merged = waitingOnJack([{ ...base, source: 'desk', id: 1, ask: 'Listen to a drive' }, { ...base, source: 'review', id: 2, ask: 'New golf sounds' }]);
  assert.deepEqual([merged.total, merged.items[0].kind, merged.items[0].ask], [1, 'review', 'New golf sounds']);
});

// ---- Feed cards
test('a shipped card says Live and an old card cannot lead', () => {
  const cards = closeShipped(CARDS, live(), NOW);
  assert.deepEqual(cards.map(c => [c.state, c.text ?? null, c.ageLabel, c.canLead]), [
    ['live', 'Live in v399 since 12:50 PM today', null, true], // was "Queued for Claude"
    ['live', 'Live in v399 since 12:50 PM today', null, true],
    ['live', 'Live in v335 since 1:43 PM today', null, true], // a commit on main, before v335
    ['In review', null, null, true], // v336 was never released
    ['Preview', null, '5 days old', false],
    ['Draft', null, '5 days old', false]
  ]);
  assert.equal(cards[0].wasState, 'Queued for Claude');
  assert.equal(leadCard(cards.filter(c => c.app === 'Sports Hub')).at, CARDS[1].at);
  assert.equal(leadCard(cards.filter(c => c.app === 'Card Vault')), null);
});

test('a lower number is not proof that a build shipped', () => {
  const portfolio = one('portfolio', ['Portfolio v337 · Weekly list', 'Options v335 candidate · Compare calls']);
  const close = card => closeShipped([{ app: 'Portfolio', state: 'Preview', at: NOW, ...card }], [portfolio], NOW)[0].text ?? null;
  assert.equal(close({ version: 'v336' }), null); // skipped, never released
  assert.match(close({ version: 'v335' }), /^Live in v335/);
  const told = { ...portfolio, shipped: { eeee22223333: 'v337' } }; // HQ knows which build went out
  assert.match(closeShipped([{ app: 'Portfolio', state: 'Queued', at: NOW, build: 'eeee22223333' }], [told], NOW)[0].text, /^Live in v337/);
  // The same id on another app's card means nothing.
  assert.equal(closeShipped([{ app: 'Card Vault', state: 'Queued', at: NOW, build: 'eeee22223333' }], [told], NOW)[0].text, undefined);
});

test('a card turns old after 48 hours', () => {
  const age = at => { const [c] = closeShipped([{ app: 'Sports Hub', at }], [], NOW); return [c.ageLabel, c.canLead]; };
  assert.deepEqual(age('2026-12-21T14:46:00-05:00'), [null, true]);
  assert.deepEqual(age('2026-12-21T14:44:00-05:00'), ['2 days old', false]);
  assert.deepEqual(age(undefined), [null, false]); // no date, no claim, no lead
});

// ---- Shared pieces, the demo and the public folder
test('names, times and plain lines', () => {
  for (const [name, key] of [['Analyze', 'portfolio'], ['Portfolio Dashboard', 'portfolio'], ['Play Links', 'caddie'], ['caddie/golfplus', 'caddie'], ['Ebay', 'cards'], ['oculus', 'spatial']]) assert.equal(findApp(name).key, key);
  assert.equal(findApp('HQ operations'), null);
  assert.equal(APPS.length, 8);
  assert.match(findApp('cards').versionUrl('abc1234'), /\/Ebay\/abc1234\/docs\/sw\.js$/);
  assert.match(findApp('spatial').runsUrl, /branch=gh-pages/);
  assert.deepEqual([clock(0), clock(720), clock(775)], ['12:00 AM', '12:00 PM', '12:55 PM']);
  assert.equal(eastern('2026-12-24T04:59:00Z').minutes, 23 * 60 + 59);
  assert.equal(plain(`Fixes totals (${PR}12) in build 5deeee38294f`), 'Fixes totals in build');
  assert.equal(plain('Duo layouts for decks, folding contents, remembered place, status fixes; Continue no longer resumes the last course', 60), 'Duo layouts for decks, folding contents, remembered place');
  assert.deepEqual(readLedger(`/* note */\nwindow.HQ_LEDGER = ${JSON.stringify(LEDGER)};\n`), LEDGER);
});

test('demo.html is what the kit answers today', () => {
  assert.equal(readFileSync(`${folder}demo.html`, 'utf8'), render(), 'run: node kit/make-demo.mjs');
});

test('nothing private is in this folder', () => {
  const PRIVATE = [
    [/\$\s?\d/, 'dollar amount'],
    [/[•*]{2,}\s?\d{2,}/, 'account digits'],
    [/(?<!:)#\d+\b/, 'pull request number'],
    [/\b(?:balance|net worth|buying power|margin debt|equity of)\b/i, 'financial detail'],
    [/\b(?:password|passphrase|api[_ -]?key|secret|bearer|gh[pousr]_\w+|sk-\w{8,})\b/i, 'credential'],
    [/[\w.+-]+@[\w-]+\.[a-z]{2,}/i, 'email address'],
    [/(?:docs|drive|sheets)\.google\.com|claude\.ai|claude\.site|chatgpt\.\w+|openai\.com|supabase\.co/i, 'private link'],
    [/\b(?:trig|cse|session|toolu)_\w{6,}/, 'task or session id'],
    [/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/i, 'artifact or note id'],
    [/(?<![\w-])(?=[\w-]*[A-Z])(?=[\w-]*\d)[\w-]{33,}(?![\w-])/, 'document id'],
    [/\b(?:sonnet|(?:opus|fable|haiku)\s\d)/i, 'model version']
  ];
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.replace('//', '/'));
  assert.ok(files.length >= 10);
  const found = [];
  for (const file of files) {
    readFileSync(file, 'utf8').split('\n').forEach((text, i) => {
      if (/^\s*\[\/.*\/i?, '[a-z ]+'\],?$/.test(text)) return; // the patterns above
      for (const [pattern, what] of PRIVATE) if (pattern.test(text)) found.push(`${file.replace(folder, '')}:${i + 1} ${what}: ${text.trim().slice(0, 80)}`);
    });
  }
  assert.deepEqual(found, []);
  // The patterns do catch what they are meant to.
  const bad = ['$' + '12', '••' + '1234', PR + '447', 'a' + '@' + 'b.co', 'docs.google' + '.com/x', 'trig' + '_abcdef12', '1oyJS2uyoBF8' + '-TET3fLxU-hvlke9U805GXNhFjMb4k8Q'];
  for (const text of bad) assert.ok(PRIVATE.some(([p]) => p.test(text)), text);
});
