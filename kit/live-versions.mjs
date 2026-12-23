// Which version of each app is really live, and how a test copy compares with it.
import { findApp, isPublishRun, plain, toMs } from './shared.mjs';

// ---- Reading a version out of a title
const NUMBER = { whole: '\\d{1,4}(?![.\\d])', dotted: '\\d+\\.\\d+(?:\\.\\d+)?' };
const TAGS = Object.fromEntries(Object.entries(NUMBER).map(([kind, n]) => {
  const v = kind === 'dotted' ? 'v?' : 'v'; // Spatial HQ writes "(2.4.4)" with no v
  const tail = '(?:\\s+(?:candidate|beta|rc\\d*))?';
  return [kind, {
    // "v321 · Text", "Options v335 candidate · Text", "Caddie HQ v294 (links): Text", "v315-v316: Text"
    lead: new RegExp(`^((?:[a-z][\\w+&’'-]*\\s+){0,4})\\(?v(?:\\d+[-–/]v?)?(${n})\\)?${tail}(?:\\s*\\([^)]*\\))?(\\s*[:·•|–—-])?\\s+(\\S.*)$`, 'i'),
    // "Text (v307)", "Text (2.4.4)", "Text, v75", "Text — v116", "Text; release v71"
    trail: new RegExp(`^(.+?)[\\s,;]*(?:\\(${v}(${n})${tail}\\)|[,;–—]\\s*(?:release\\s+)?v(${n}))$`, 'i'),
    // "Skyline 2.4 • Text", "Build 1.3.0: Text", "Release Spatial HQ 2.3 across ..."
    bare: kind === 'dotted' && new RegExp(`^(Release |Build )?(?:[A-Z]\\w*\\s+){0,3}(${n})(\\s*[:·•|–—-])?\\s+(\\S.*)$`)
  }];
}));

// Titles that can name a version without being a release of it.
const NOT_A_RELEASE = /^(?:(?:data|docs?|tests?|ci|chore|research|lab|log|claude\.md)(?:\([^)]*\))?:|merge (?:main|branch|remote))/i;
const NOT_A_NAME = /^(?:fix|merge|bump|revert|restore|record|retry|rebuild|redeploy|document|note|test|verify|prepare|plan|draft|build)\b/i;
const SHIPS = /^(?:release|publish|ship)\b/i;

const noPr = title => title.replace(/(?:\s*\(#\d+\))+\s*$/, '').trim();

// GitHub's own merge title says nothing. The real title is the first line under it.
function titleOf(commit) {
  const [first, ...rest] = String(commit?.commit?.message ?? '').split('\n');
  const below = /^Merge pull request #\d+ from /.test(first) && rest.find(l => l.trim());
  return noPr((below || first).trim()).replace(/^(?:Merge|(?:feat|fix|perf|style|refactor)(?:\([^)]*\))?):\s+/i, '');
}

function readTag(app, title) {
  if (NOT_A_RELEASE.test(title)) return null;
  const { lead, trail, bare } = TAGS[app.numbering];
  let m = lead.exec(title);
  if (m) {
    const [, name, version, mark, text] = m;
    if (!name || SHIPS.test(name) || (mark && !NOT_A_NAME.test(name))) return { version, text };
  }
  if ((m = bare && bare.exec(title)) && (m[1] || m[3])) return { version: m[2], text: m[4] };
  if ((m = trail.exec(title))) return { version: m[2] || m[3], text: m[1] };
  return null;
}

function newer(a, b) {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

// Reads the version constant ("const APP_VERSION = 'v399'") or, in a page, its "?v=399" tags.
export function versionInFile(appName, text) {
  const app = findApp(appName);
  if (!app || typeof text !== 'string') return null;
  const fits = new RegExp(`^(?:${NUMBER[app.numbering]})$`);
  const named = [...text.matchAll(/\b(?:APP_VERSION|BUILD_BASE|CACHE_VERSION|VERSION|BUILD|CACHE)\s*=\s*['"`](?:[a-z-]+-)?v?([\d.]+)['"`]/g)].map(m => m[1]);
  const tagged = [...text.matchAll(/\?v=([\d.]+)["']/g)].map(m => m[1]);
  const count = v => tagged.filter(t => t === v).length;
  return named.find(v => fits.test(v)) || tagged.filter(v => fits.test(v)).sort((a, b) => count(b) - count(a))[0] || null;
}

// ---- Main, newest first. Work done on side branches is left out, except that a
// merge with no version in its own title takes the newest version it brought in.
function readMain(app, commits) {
  const bySha = new Map(commits.map(c => [c.sha, c]));
  const line = [];
  for (let c = commits[0]; c && !line.includes(c); c = bySha.get(c.parents?.[0]?.sha)) line.push(c);
  if (line.length === 1 && !commits[0].parents) line.push(...commits.slice(1));
  const onMain = new Set(line);

  const broughtIn = merge => {
    const found = [];
    const queue = merge.parents.slice(1).map(p => p.sha);
    const seen = new Set();
    while (queue.length) {
      const c = bySha.get(queue.shift());
      if (!c || onMain.has(c) || seen.has(c)) continue;
      seen.add(c);
      const tag = readTag(app, titleOf(c));
      if (tag) found.push(tag);
      queue.push(...(c.parents || []).map(p => p.sha));
    }
    return found.reduce((best, t) => !best || newer(t.version, best.version) ? t : best, null);
  };

  const undone = new Map(); // title of a rolled back release, and the place of the commit that did it
  return line.map((c, place) => {
    const title = titleOf(c);
    const entry = { sha: c.sha, at: c.commit?.committer?.date ?? null, version: null, title: null };
    const rollback = /^Revert "(.+)"$/.exec(title);
    if (rollback) {
      undone.set(noPr(rollback[1]), place);
      return entry;
    }
    const tag = readTag(app, title.replace(/^Reapply "(.+)"$/, (_, t) => noPr(t))) || (c.parents?.length > 1 ? broughtIn(c) : null);
    if (!tag) return entry;
    const undoneAt = undone.get(title) ?? null;
    undone.delete(title);
    return { ...entry, version: tag.version, title: plain(tag.text) || null, undoneAt };
  });
}

// ---- Publishing runs, each tied to the commit on main that it put online
function readPublishes(app, runs, main) {
  const place = sha => sha ? main.findIndex(c => c.sha.startsWith(sha)) : -1;
  return runs.filter(r => isPublishRun(app, r)).map(r => ({
    // Spatial HQ's runs name the commit in their message: "Deploy production: root main@73ff417".
    at: Math.max(place(r.head_sha), place(/\bmain@([0-9a-f]{7,40})/.exec(r.head_commit?.message ?? '')?.[1])),
    ok: r.conclusion === 'success',
    failed: ['failure', 'timed_out', 'startup_failure', 'action_required'].includes(r.conclusion),
    started: toMs(r.created_at),
    finished: r.updated_at
  })).filter(r => r.at >= 0);
}

const rows = (body, field) => Array.isArray(body) ? body : Array.isArray(body?.[field]) ? body[field] : [];
const say = version => version ? `v${version}` : null;

function readApp(entry) {
  const app = findApp(entry.app);
  const last = entry.previous?.liveVersion ? entry.previous : null;
  const result = more => ({
    app: app?.app ?? entry.app, key: app?.key ?? null, shared: app?.shared ?? false,
    liveVersion: null, liveTitle: null, liveAt: null, liveUrl: app?.url ?? null,
    state: 'unknown', reason: null, next: null, liveCommit: null, main: [], ...more
  });
  // With nothing new to go on, the last known answer stands and says why.
  const keep = (state, reason, more) => result({
    ...(last && { liveVersion: last.liveVersion, liveTitle: last.liveTitle, liveAt: last.liveAt, liveCommit: last.liveCommit ?? null }),
    state, reason, ...more
  });

  if (!app) return result({ reason: 'This app is not in the kit’s app table.' });
  const commits = rows(entry.commits);
  if (!commits.length) return keep('unknown', 'GitHub sent no list of changes.');

  const main = readMain(app, commits);
  const releases = main.map((c, place) => ({ ...c, place })).filter(c => c.version);
  const best = list => list.reduce((top, r) => !top || newer(r.version, top.version) ? r : top, null);
  const allRuns = rows(entry.runs, 'workflow_runs');
  const publishes = readPublishes(app, allRuns, main);
  const good = publishes.filter(p => p.ok);
  const online = good.length ? Math.min(...good.map(p => p.at)) : Infinity; // newest commit known to be online
  const newest = best(releases.filter(r => r.undoneAt === null));
  const onSite = versionInFile(app.key, entry.siteText); // read from the real app itself
  const inCode = versionInFile(app.key, entry.versionText); // read from main

  // The first good publish that included the release. If the list of runs starts later than
  // the release, that moment is out of view and the merge time is the closest true one.
  const liveAt = release => {
    const first = good.filter(p => p.at <= release.place).sort((a, b) => toMs(a.finished) - toMs(b.finished))[0];
    const inView = first && (first.at === release.place || allRuns.some(r => toMs(r.created_at) <= toMs(release.at)));
    return inView ? first.finished : release.at;
  };
  // For a version that no title in view names, the last answer may still know its title and date.
  const untitled = (version, more) => {
    const known = last?.liveVersion === say(version);
    return result({
      liveVersion: say(version), ...(known && { liveTitle: last.liveTitle, liveAt: last.liveAt, liveCommit: last.liveCommit ?? null }),
      state: 'live', reason: known ? null : `None of the last ${main.length} changes has this version in its title.`, main, ...more
    });
  };
  const live = (release, more) => result({
    liveVersion: say(release.version), liveTitle: release.title, liveAt: liveAt(release),
    liveCommit: release.sha, state: 'live', main, ...more
  });
  const waiting = release => {
    const tries = publishes.filter(p => p.at <= release.place).sort((a, b) => b.started - a.started);
    const failed = Boolean(tries[0]?.failed);
    return {
      state: 'deploying', next: { version: say(release.version), title: release.title, failed },
      reason: `${say(release.version)} ${failed ? 'did not publish. The last try failed.' : 'is on its way.'}`
    };
  };

  // The app's own page is the strongest proof there is.
  if (onSite) {
    const match = releases.find(r => r.version === onSite);
    const ahead = newest && newer(newest.version, onSite) ? waiting(newest) : {};
    return match ? live(match, ahead) : untitled(onSite, ahead);
  }
  if (!good.length) {
    return keep(newest && publishes.length ? 'deploying' : 'unknown', 'No finished publish in the runs that were passed in.', { main });
  }
  // A rolled back release stays live until its rollback is online too.
  const current = best(releases.filter(r => r.place >= online && (r.undoneAt === null || r.undoneAt < online)));

  // The code on main can be ahead of every title when a release forgot its number.
  if (inCode && (!newest || newer(inCode, newest.version))) {
    if (online === 0 || last?.liveVersion === say(inCode)) return untitled(inCode);
    const next = { state: 'deploying', next: { version: say(inCode), title: null, failed: false }, reason: 'The newest change is still publishing.' };
    return current ? live(current, next) : keep('deploying', next.reason, { main });
  }
  if (!newest) return keep('unknown', `No version in the last ${main.length} changes, and no version file was passed in.`, { main });
  if (!current) return keep('deploying', waiting(newest).reason, { ...waiting(newest), main });
  return current === newest ? live(current) : live(current, waiting(newest));
}

/**
 * input: one entry per app, `{ app, commits, runs }`, exactly as GitHub returns them.
 * Optional: `versionText` (the version file as of commits[0]), `siteText` (the same file read
 * from the real app's address) and `previous` (this function's last answer for the app).
 */
export function liveVersions(input) {
  const list = Array.isArray(input) ? input : Object.entries(input || {}).map(([app, entry]) => ({ app, ...entry }));
  return list.map(readApp);
}

const BEHIND = 'test is behind the real app';
const NEWER = 'test is newer';
const SAME = 'same';

/**
 * live: one answer from liveVersions.
 * test: `{ version, base, ownChanges?, adds?, github? }`.
 *   base        the newest commit from main inside the test copy
 *   ownChanges  true or a count when the test has work of its own on top
 *   adds        plain words for that work, shown as "Test adds: …"
 *   github      GitHub's own answer for /compare/main...<test commit>. It fills in base and ownChanges.
 */
export function compare(live, test) {
  const main = live?.main || [];
  const github = test?.github?.merge_base_commit ? test.github : null;
  const base = github?.merge_base_commit.sha || test?.base || '';
  const answer = (result, line, why) => ({ result, line, why });
  if (!live?.liveCommit) return answer(null, null, 'The live version is not tied to a commit yet.');

  const place = sha => sha.length >= 7 ? main.findIndex(c => c.sha.startsWith(sha) || sha.startsWith(c.sha)) : -1;
  const from = place(base);
  const release = place(live.liveCommit);
  if (from < 0 && !github) return answer(null, null, 'The test’s base commit is not on main. Pass GitHub’s comparison.');
  if (from < 0 && release < 0) return answer(null, null, 'Both are older than the changes that were passed in.');

  if (from < 0 || (release >= 0 && from > release)) {
    const built = main.slice(from < 0 ? main.length : from).find(c => c.version);
    return answer(BEHIND, 'Test is behind the real app', `It was built on ${built ? say(built.version) : 'an older version'}. The real app is ${live.liveVersion}.`);
  }
  // From here the test holds everything that is live. The number only settles whether it has more.
  const coming = main.slice(from, release < 0 ? main.length : release).find(c => c.version);
  const more = test.adds || test.ownChanges || github?.ahead_by || coming || newer(String(test.version ?? '').replace(/^v/, ''), live.liveVersion.slice(1));
  if (!more) return answer(SAME, null, `Both are ${live.liveVersion}.`);
  const adds = plain(test.adds || coming?.title || '');
  return answer(NEWER, adds ? `Test adds: ${adds}` : 'Test has changes that are not live yet', `It has everything in ${live.liveVersion}, plus new work.`);
}
