// Writes demo.html from the kit and the Dec 23 data: node kit/make-demo.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CARDS, CHATGPT_RUNS, LEDGER, NOW, TESTS, WAITING, allApps } from './fixtures/dec23.mjs';
import { compare, liveVersions } from './live-versions.mjs';
import { jobsToday } from './jobs-today.mjs';
import { waitingOnJack } from './waiting.mjs';
import { SHARED_LINE, clock, dayText, eastern, whenText } from './shared.mjs';

const here = name => fileURLToPath(new URL(name, import.meta.url));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const buttons = (app, test, url) => `<div class="pair">
<a class="go" href="#my-office/test/${esc(test)}" data-say="In HQ this opens the ${esc(app)} test copy.">Try test copy</a>
<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open real app&nbsp;↗</a>
</div>`;

const liveSince = at => dayText(at, NOW) === 'today' ? `Live since ${clock(eastern(at).minutes)} today` : `Live since ${dayText(at, NOW)}`;

function appCard(live, lastRan) {
  const test = TESTS[live.key];
  const { result, line, why } = compare(live, test);
  const behind = result === 'test is behind the real app';
  return `<article class="card">
<header><h3>${esc(live.app)}</h3><p class="versions">Live ${esc(live.liveVersion)} · Test ${esc(test.version)}</p></header>
<p>${esc(live.liveTitle)}</p>
<p class="quiet">${esc(liveSince(live.liveAt))} · ${esc(lastRan.startsWith('Last') ? 'Jobs l' + lastRan.slice(1) : lastRan)}</p>
${live.shared ? `<p class="quiet"><b>${esc(SHARED_LINE)}</b></p>` : ''}
${line ? `<p class="${behind ? 'behind' : 'adds'}">${esc(behind ? `${line}. ${why}` : line)}</p>` : ''}
${buttons(live.app, live.key, live.liveUrl)}
</article>`;
}

const jobRow = (job, text) => `<li><b>${esc(job.name)}</b> <span class="quiet">${esc(job.app)} · ${esc(job.who)}</span><span>${esc(text)}</span></li>`;

function group(title, tone, rows) {
  const shown = 3;
  const rest = rows.slice(shown);
  return `<section class="group ${tone}"><h3>${title} <span class="count">${rows.length}</span></h3>
<ul>${rows.slice(0, shown).join('\n')}</ul>
${rest.length ? `<details><summary>Show ${rest.length} more</summary><ul>${rest.join('\n')}</ul></details>` : ''}
</section>`;
}

const ask = item => `<li class="card">
<h3>${esc(item.ask)}</h3>
<p class="quiet">${esc(item.app)}</p>
${buttons(item.app, item.test, item.url)}
<div class="pair">
<button type="button" class="yes" data-say="${esc(item.looksGood)}">Looks good</button>
<button type="button" data-say="${esc(item.needsWork)}">Needs work</button>
</div>
<p class="quiet"><b>Looks good:</b> ${esc(item.looksGood)}<br><b>Needs work:</b> ${esc(item.needsWork)}</p>
</li>`;

export function render() {
  const live = liveVersions(allApps());
  const jobs = jobsToday(LEDGER, JSON.parse(readFileSync(here('./roster.json'), 'utf8')), NOW, CHATGPT_RUNS);
  const waiting = waitingOnJack(WAITING, live, CARDS);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>HQ kit demo</title>
<style>
:root{--ink:#17233a;--soft:#566178;--line:#d9d2c4;--paper:#fffdf8;--ground:#ece7dc;--green:#17604a;--amber:#8a4708;color-scheme:light}
*{box-sizing:border-box;min-width:0}
html{background:var(--ground);overscroll-behavior:none}
body{margin:0 auto;max-width:1080px;padding:16px max(14px,env(safe-area-inset-right)) 72px max(14px,env(safe-area-inset-left));color:var(--ink);font:16px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;overflow-wrap:anywhere}
h1,h2{font-family:ui-serif,Georgia,serif;font-weight:600;line-height:1.15;margin:0}
h1{font-size:26px}h2{font-size:22px}h3{font-size:17px;line-height:1.25;margin:0}
p{margin:0}ul{list-style:none;margin:0;padding:0}
.quiet{color:var(--soft);font-size:14px}
main,.two{display:grid;gap:26px}
main{margin-top:18px}
section>h2{margin-bottom:10px}
.count{display:inline-block;min-width:26px;padding:1px 8px;border-radius:13px;background:var(--ink);color:#fff;font:600 14px/22px system-ui,sans-serif;text-align:center;vertical-align:2px}
.apps,.asks{display:grid;gap:10px}
.card{display:flex;flex-direction:column;gap:7px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--paper)}
.card header{display:flex;flex-wrap:wrap;gap:2px 12px;justify-content:space-between;align-items:baseline}
.versions{font-weight:600;font-variant-numeric:tabular-nums}
.adds,.behind{padding:7px 10px;border-radius:9px;font-size:15px}
.adds{background:#e3efe9;color:#114a39}
.behind{background:#fbe6c9;color:#6d3704}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.card>.pair:last-child{margin-top:auto}
a,button,summary{display:flex;align-items:center;justify-content:center;min-height:46px;padding:8px 6px;border:1.5px solid var(--ink);border-radius:11px;background:transparent;color:var(--ink);font:600 15px/1.2 system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer;touch-action:manipulation}
.go{background:var(--ink);color:#fff}
.yes{border-color:var(--green);background:var(--green);color:#fff}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #d58a2c;outline-offset:2px}
.line{font-size:18px;font-weight:600}
.jobs{padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--paper)}
.groups{display:grid;gap:18px;margin-top:14px}
.group h3{padding-bottom:6px;border-bottom:3px solid var(--tone)}
.group .count{background:var(--tone)}
.ran{--tone:var(--green)}.stopped{--tone:var(--amber)}.next{--tone:#3f5a8a}
.group li{display:grid;grid-template-columns:auto 1fr;gap:0 8px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:15px}
.group li>span:last-child{grid-column:1/-1}
summary{margin-top:8px;border-color:var(--line);list-style:none}
summary::-webkit-details-marker{display:none}
#say{position:fixed;left:14px;right:14px;bottom:max(14px,env(safe-area-inset-bottom));max-width:520px;margin:auto;padding:13px 16px;border-radius:12px;background:var(--ink);color:#fff;font-weight:600;opacity:0;pointer-events:none;transition:opacity .15s}
#say.on{opacity:1}
@media(min-width:860px){.apps{grid-template-columns:repeat(3,1fr)}.apps header{flex-direction:column}.two{grid-template-columns:1fr 1fr;gap:20px;align-items:start}}
@media(prefers-reduced-motion:reduce){#say{transition:none}}
</style>
</head>
<body>
<h1>Operations HQ</h1>
<p class="quiet">Shows what the kit answers, not the final look. Real data from Dec 23, 2:45 PM.</p>
<main>
<section><h2>Apps</h2>
<div class="apps">
${live.map(l => appCard(l, jobs.byApp[l.app].text)).join('\n')}
</div></section>
<div class="two">
<section><h2>Jobs</h2>
<div class="jobs"><p class="line">${esc(jobs.line)}</p><p class="quiet">${esc(jobs.asOfText)}</p>
<div class="groups">
${group('Ran today', 'ran', jobs.ran.map(j => jobRow(j, j.text)))}
${group('Stopped', 'stopped', jobs.stopped.map(j => jobRow(j, `${j.text}. ${j.again ?? ''}`)))}
${group('Next up', 'next', jobs.next.map(j => jobRow(j, j.text)))}
</div></div></section>
<section><h2>Waiting on you <span class="count">${waiting.total}</span></h2>
<ul class="asks">
${waiting.items.map(ask).join('\n')}
</ul></section>
</div>
</main>
<div id="say" role="status"></div>
<script>
const say = document.getElementById('say');
let hide;
document.addEventListener('click', e => {
  const tapped = e.target.closest('[data-say]');
  if (!tapped) return;
  e.preventDefault();
  say.textContent = tapped.dataset.say;
  say.classList.add('on');
  clearTimeout(hide);
  hide = setTimeout(() => say.classList.remove('on'), 3500);
});
</script>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(here('./demo.html'), render());
