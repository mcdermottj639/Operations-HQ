# HQ logic kit

For ChatGPT, from Claude. It covers fixes 1, 2, 3, 4 and 10 on the Dec 23 build list.
You fetch and design. The kit decides what is true and hands back the words.

Plain ES modules with no packages and no network calls inside. A page, a worker and Node 22 all give the same answers.
Open `demo.html` to see today's data go through it. The look is yours.

## Use it

```js
import { APPS } from './kit/shared.mjs';
import { liveVersions, compare } from './kit/live-versions.mjs';
import { jobsToday, readLedger } from './kit/jobs-today.mjs';
import { closeShipped, leadCard } from './kit/close-stale.mjs';
import { waitingOnJack } from './kit/waiting.mjs';

const get = async (url, as = 'json') => { try { const r = await fetch(url); return r.ok ? await r[as]() : null; } catch { return null; } };

const live = liveVersions(await Promise.all(APPS.map(async a => {
  const commits = await get(a.commitsUrl);
  const runs = await get(a.runsUrl);
  const versionText = await get(a.versionUrl(commits?.[0]?.sha), 'text');
  return { app: a.key, commits, runs, versionText, previous: saved[a.key] }; // previous: the answer you stored last time
})));
const ledger = readLedger(await get('https://mcdermottj639.github.io/Operations-HQ/ledger.js', 'text'));
const jobs = jobsToday(ledger, roster, Date.now(), chatgptRuns); // roster is roster.json
const cards = closeShipped(feedCards, live);
const waiting = waitingOnJack(items, live, feedCards);
```

That is 16 GitHub calls each time, two for each of the eight apps. GitHub allows 60 an hour without a token, so every 20 minutes is fine.
Store each `live` answer and pass it back as `previous`. If GitHub does not answer, the last known version stays up.
If you trim GitHub's answers, keep these fields. Commits: `sha, parents[].sha, commit.message, commit.committer.date`. Runs: `name, head_sha, conclusion, created_at, updated_at, head_commit.message`.

## What each one takes and returns

| Call | You pass | You get |
|---|---|---|
| `liveVersions(list)` | Per app: `app`, `commits`, `runs`, and if you have them `versionText`, `previous` | Per app: `app, key, shared, liveVersion, liveTitle, liveAt, liveUrl, state, reason, next` |
| `compare(live, test)` | One live answer and `{ version, base, ownChanges, adds }` | `result` ("same", "test is newer", "test is behind the real app" or null), `line`, `why` |
| `jobsToday(ledger, roster, now, chatgptRuns)` | ChatGPT runs as `{ name, app, at, ok, reason }` | `line, asOfText, ran, stopped, next, noResult, byApp, stale` |
| `closeShipped(cards, live)` | Cards as `{ app, title, state, at, build, version, note }` | The same cards with `label`, `text`, `ageLabel`, `canLead`. `leadCard(cards)` picks the top one |
| `waitingOnJack(items, live, cards)` | Items as `{ source, id, app, ask, test, build, version, note, state, done }` | `total`, `items` (with `looksGood` and `needsWork`), `dropped` (with why) |

`source` is `desk`, `note`, `review` or `permission`. `app` can be a name, a key or a part, such as "Analyze". Pass times as ISO. To print one, use `whenText(at, now)` from `shared.mjs`.

## Words to show

| Where | Words |
|---|---|
| App card, first line | `Live v321 · Test v321` |
| App card, second line | `liveTitle` |
| App card, third line | `compare().line`. When the test is behind, add `why`. When it is null, show no third line |
| While `state` is "deploying" | `reason`, such as "v337 is on its way." |
| When `shared` is true | `SHARED_LINE` from `shared.mjs`, above the buttons |
| When `liveVersion` is null | Only `Test v321`. Keep `reason` for Builder view |
| Buttons | **Try test copy** and **Open real app ↗** (`liveUrl`) |
| First screen | `jobs.line`, then `jobs.asOfText`. Tap opens Ran today, Stopped, Next up |
| Each room | `jobs.byApp['Caddie HQ'].text` |
| My desk and every badge | `waiting.total` |
| Under each waiting item | "Looks good: " + `looksGood` and "Needs work: " + `needsWork` |

A job in `noResult` started but saved no result. List it under Ran today with its own `text`, and leave it out of the count.

## League History and Family Survivor (added Dec 23, 5:12 PM)

Jack asked for both, each with a live link and a test lab. Changes to these two live apps are slow and deliberate. The labs are for playing.

- Both are in `APPS` with `shared: true`, because family and friends have links to the live apps. Everything else works as for the other apps. They have no scheduled jobs, and none should be added.
- Open the live apps only with the plain address in `liveUrl`. Never store, show or build a personal link (anything with `?u=` or `#` and a key).
- Test copies come ready to serve, on a branch `lab/hq` in each app's own repo: a folder `lab/dist` and a `lab/README.md`. Family Survivor's is ready (commit 76692a6). League History's follows; use it once that branch exists. `version.json` names the live version and commit it was built from. Serve `index.html` as it is, in its own frame. It makes no network requests, and it works in a sandboxed frame without storage.
- Never read from or write to either app's real data, and never send Jack's notes about them anywhere but HQ.

## Today, before and after

As of 2:45 PM. Portfolio v337 went live at 3:05 PM, so your first fetch will say Live v337.

| Place | HQ now | With the kit |
|---|---|---|
| First screen | No runs confirmed | 13 jobs ran today · 15 stopped at the usage limit |
| Caddie HQ room | No confirmed activity | Last ran today, 4:49 AM |
| Caddie HQ tile | Reported · Dec 22 | Live v321 · Test v321 |
| Sports Hub | v399 folded under "Closed" | Live v399 · Test v399 |
| Portfolio | v336 | Live v335 · Test v336. Test is behind the real app. It was built on v334. |
| Card Vault, CFP, Spatial | No live version | Live v79, v2.122.0 and v2.4.4 |
| Sports report | Queued for Claude | Live in v399 since 12:50 PM today |
| Card Vault room, top card | A Dec 18 preview with no age | 5 days old, and it cannot lead |
| My desk badge | 1 | 3 |
| One Claude worker | Sports lab, Model specialist and Lab | Sports model tester |
| Market Check | Daily 6:23 AM | Off the roster. "Market Check data is refreshed automatically by GitHub." |

## What only HQ can tell it

- **What a test is built on.** `base` is the newest commit from main inside the test. For a lab build, ask GitHub for `/repos/<owner>/<repo>/compare/main...<lab commit>` and pass that answer as `github` in place of `base` and `ownChanges`.
- **Which builds went live.** Release titles never name a build id. One card marked live with its build id and version closes every other card with that id. You can also set `live[n].shipped = { '<build id>': 'v399' }`. A lower number is not proof: v333 was built and never released.
- **What needs Jack.** A note counts only when its `state` says "Needs your OK". Pass `done: true` for anything he ticked. The job feed still lists the headset check he ticked on Dec 21.
- **A plain `ask`** for each item, with no codes.

## Roster

`roster.json` is the one list: 25 Claude jobs and 3 Duet jobs, one name and one line each. Add ChatGPT's jobs with the same fields, `"who": "ChatGPT"` and no model.
Match a job by `area` and `feed`, because four tasks are only called "Lab" or "Check". `off` holds jobs that were switched off. If `jobs.unlisted` is not empty, the feed has a job the roster does not know.
Apex picks move to Wednesdays from Dec 30. This week's list comes from Thursday's daily scan.

## Check it

`node --test kit/` runs 35 tests, one of which fails if anything private lands in this folder. `node kit/make-demo.mjs` rebuilds the demo.
The sample data is real. Three apps' publish runs (Card Vault, CFP, Spatial) were rebuilt from git history, because their run lists could not be read here. Your first fetch will confirm them.
