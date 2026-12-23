// Shared by the kit: the app table, Eastern time and plain wording.
// Nothing here loads data or reads a clock. The caller passes both in.

// ---- Apps
const OWNER = 'mcdermottj639';
const PAGES = 'pages build and deployment';

// publish: the workflow run that puts the app online, as it is named in runsUrl.
// numbering: 'whole' is v321, 'dotted' is v2.122.0.
// versionUrl: the small file that holds the version. Ask for it at the newest commit you
// fetched, so a release that lands between two requests cannot look live too early.
// shared: people other than Jack use the live app.
const app = (key, name, repo, numbering, versionFile, tests, also, { publish = PAGES, branch = 'main', shared = false } = {}) => ({
  key, app: name, repo, numbering, tests, also, publish, shared,
  url: `https://${OWNER}.github.io/${repo}/`,
  commitsUrl: `https://api.github.com/repos/${OWNER}/${repo}/commits?per_page=60`,
  runsUrl: `https://api.github.com/repos/${OWNER}/${repo}/actions/runs?branch=${branch}&per_page=60`,
  versionUrl: (sha = 'main') => `https://raw.githubusercontent.com/${OWNER}/${repo}/${sha}/${versionFile}`
});

export const APPS = [
  app('caddie', 'Caddie HQ', 'Golf', 'whole', 'sw.js', ['caddie', 'caddie/golfplus', 'caddie/links'],
    ['golf+', 'play links', 'links'], { publish: 'Publish Caddie HQ to gh-pages' }),
  app('sports', 'Sports Hub', 'Sports-Hub', 'whole', 'index.html', ['sports'], []),
  app('portfolio', 'Portfolio', 'portfolio-dashboard', 'whole', 'sw.js', ['portfolio', 'portfolio/analyze'],
    ['portfolio dashboard', 'analyze', 'investing', 'apex', 'agentic']),
  app('cards', 'Card Vault', 'Ebay', 'whole', 'docs/sw.js', ['cards'], [],
    { publish: 'Deploy Card Vault to GitHub Pages' }),
  app('cfp', 'CFP Study Lab', 'CFP-Study-Lab', 'dotted', 'sw.js', ['cfp'], [],
    { publish: 'Deploy to GitHub Pages' }),
  // Spatial HQ publishes from its gh-pages branch, so its runs are not on main.
  app('spatial', 'Spatial HQ', 'Oculus', 'dotted', 'src/main.js', ['spatial'], [], { branch: 'gh-pages' }),
  app('league', 'League History', 'League-History', 'whole', 'sw.js', ['league'], ['nectars bolonga', 'league'], { shared: true }),
  app('survivor', 'Family Survivor', 'family-survivor', 'whole', 'index.html', ['survivor'], ['survivor pool'], { shared: true })
];

// Jack, Dec 23: "slow and deliberate with changes" to the two apps other people have links to.
export const SHARED_LINE = 'Other people use this app. Live changes go one at a time, each with your OK.';

export const HQ_ROOM = 'HQ operations';
export const ROOMS = [...APPS.map(a => a.app), HQ_ROOM];

// Accepts a key, a name, a repo or a part of an app ("Analyze", "Play Links", "caddie/links").
export function findApp(name) {
  const want = String(name ?? '').trim().toLowerCase();
  return APPS.find(a => [a.key, a.app, a.repo, ...a.tests, ...a.also].some(n => n.toLowerCase() === want)) || null;
}

export const isPublishRun = (a, run) => run?.name === PAGES || run?.name === a.publish;

// ---- Eastern time
const DAY = 864e5;
const HOUR = 36e5;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const EASTERN = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export const toMs = at => at instanceof Date ? at.getTime() : typeof at === 'number' ? at : Date.parse(at);
export const toIso = at => new Date(toMs(at)).toISOString().replace('.000Z', 'Z');

// A moment as the Eastern calendar day (a day count) and minutes after midnight.
export function eastern(at) {
  const p = Object.fromEntries(EASTERN.formatToParts(toMs(at)).map(x => [x.type, x.value]));
  return { day: Date.UTC(+p.year, p.month - 1, +p.day) / DAY, minutes: (p.hour % 24) * 60 + +p.minute };
}

export const dayOf = isoDay => Date.parse(`${isoDay}T00:00:00Z`) / DAY;
export const weekdayOf = day => (day + 4) % 7; // 0 is Sunday

// The moment an Eastern clock time happens. When clocks spring forward, 2:30 AM does not
// exist and becomes 3:30 AM. When they fall back, the first of the two 1:30 AMs is used.
export function moment(day, minutes) {
  const utc = day * DAY + minutes * 6e4;
  for (const offset of [4, 5]) {
    const at = utc + offset * HOUR;
    const back = eastern(at);
    if (back.day === day && back.minutes === minutes) return at;
  }
  return utc + 5 * HOUR;
}

export function clock(minutes) {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function dayText(at, now) {
  const day = eastern(at).day;
  const near = { 0: 'today', [-1]: 'yesterday', 1: 'tomorrow' }[day - eastern(now).day];
  const date = new Date(day * DAY);
  return near || `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export const whenText = (at, now) => `${dayText(at, now)}, ${clock(eastern(at).minutes)}`;

// "Dec 22 9:17 AM" has no year. It is the latest such time that is not after the check.
export function readStamp(label, asOf) {
  const m = /^([A-Z][a-z]{2}) (\d{1,2}),? (\d{1,2}):(\d{2}) ([AP])M\b/.exec(String(label ?? ''));
  const month = m ? MONTHS.indexOf(m[1]) : -1;
  if (month < 0) return null;
  const minutes = (m[3] % 12) * 60 + +m[4] + (m[5] === 'P' ? 720 : 0);
  const year = new Date(eastern(asOf).day * DAY).getUTCFullYear();
  const at = y => moment(Date.UTC(y, month, +m[2]) / DAY, minutes);
  return at(year) > toMs(asOf) + DAY ? at(year - 1) : at(year);
}

// ---- Plain wording
const CODES = [
  /#\d+\b/g, // pull request numbers
  /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, // long ids
  /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,64}\b/g, // commit and build ids
  /\b[A-Z]{2,}(?:-[A-Z0-9]+)*-\d+(?:-[A-Z0-9]+)*\b/g, // ticket codes
  /\b\w+_\w+\b/g // names from code
];

// One short plain line: no codes, no pull request numbers, cut at a natural break.
export function plain(text, max = 100) {
  let s = String(text ?? '').split('\n')[0];
  for (const code of CODES) s = s.replace(code, '');
  s = s.replace(/\([\s,;:·]*\)/g, '').replace(/\s+/g, ' ').replace(/\s+(?=[,.;:!?)])/g, '')
    .replace(/^[\s,.;:·•|–—-]+|[\s,.;:·•|–—-]+$/g, '');
  if (s.length > max) {
    const cut = s.slice(0, max + 1);
    const at = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf(', '), cut.lastIndexOf('. '), cut.lastIndexOf(' — '));
    s = at > max / 3 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
  }
  return /^[a-z][A-Z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1); // leaves iPhone and eBay alone
}
