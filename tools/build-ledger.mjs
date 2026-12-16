#!/usr/bin/env node
// Turns the text of the Claudex doc "Operations HQ — Claude task ledger" into ledger.js,
// the public-safe status file the site reads. Deterministic: no judgment calls here.
// Usage: node tools/build-ledger.mjs <ledger-text-file> [out=ledger.js]
// PUBLIC OUTPUT. Only task name, cadence, last-fired date/time, a status word and
// blocker text survive, and each is scrubbed of account digits, ids and dollar amounts.
import fs from 'node:fs';
const [, , src, out = 'ledger.js'] = process.argv;
if (!src) { console.error('usage: build-ledger.mjs <ledger-text-file> [out]'); process.exit(2); }
const text = fs.readFileSync(src, 'utf8');

const clean = s => String(s || '').replace(/\\+/g, '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
const scrub = s => clean(s)
  .replace(/\(?[•·*]{2,}\s?\d{2,}\)?/g, '')        // (••3900)
  .replace(/\s[·•]\s\d{3,}\b/g, '')                 // · 0741
  .replace(/\$\s?[\d,.]+[kKmM]?/g, '')              // dollar amounts
  .replace(/\bPR\s*#?\d+\b/gi, '').replace(/#\d+/g, '') // PR / issue ids
  .replace(/\b(?!20\d\d\b)\d{4,}\b/g, '')           // any other long number
  .replace(/https?:\/\/\S+/g, '')
  .replace(/\s+([,.;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

// Ledger and task times are Eastern wall times. Reject invalid dates instead
// of letting JS roll them into a different month or across the DST gap.
const am = text.match(/Ledger as of:?\**\s*(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})\s*([AP]M)?\b/i);
if (!am) { console.error('REFUSED: no "Ledger as of: YYYY-MM-DD HH:MM" line found.'); process.exit(1); }
const [, Y, M, Dd, h0, mi, ap] = am;
function wallHour(h, suffix) {
  if (!suffix) return +h < 24 ? +h : NaN;
  return +h >= 1 && +h <= 12 ? (+h % 12) + (/p/i.test(suffix) ? 12 : 0) : NaN;
}
const stamp = `${Y}-${M}-${Dd}T${String(wallHour(h0, ap)).padStart(2, '0')}:${mi}:00`;
const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function easternISO(local) {
  return ['-04:00', '-05:00'].map(off => local + off).find(iso => {
    if (!Number.isFinite(Date.parse(iso))) return false;
    const p = Object.fromEntries(eastern.formatToParts(new Date(iso)).map(t => [t.type, t.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00` === local;
  });
}
const asOfISO = easternISO(stamp);
if (!asOfISO) { console.error('REFUSED: invalid Eastern ledger time.'); process.exit(1); }
const partial = /How this refresh was made:\s*PARTIAL\b/i.test(clean(text));
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function fireTime(last) {
  // Only consume a leading timestamp. A creation time or next run in a note
  // is never evidence of a fire. Compare like-for-like Eastern wall minutes.
  const match = last.match(/^([a-z]{3}) (\d{1,2}),? (\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?\b/i);
  if (!match) return null;
  const [, mo, day, hh, mm, suffix] = match;
  const month = months.indexOf(cap(mo.toLowerCase()));
  const hour = wallHour(hh, suffix);
  if (month < 0 || !Number.isFinite(hour) || +mm > 59) return null;
  const year = +Y - (month === 11 && +M === 1 ? 1 : 0);
  const pad = n => String(n).padStart(2, '0');
  const iso = easternISO(`${year}-${pad(month + 1)}-${pad(day)}T${pad(hour)}:${mm}:00`);
  if (!iso || Date.parse(iso) > Date.parse(asOfISO)) return null;
  return { time: Date.parse(iso), label: `${months[month]} ${+day} ${hour % 12 || 12}:${mm} ${hour >= 12 ? 'PM' : 'AM'}` };
}

// ---- tables
// Drive exports the doc's tables either as markdown ("| A | B |") or as plain "A | B" lines; accept both.
const rows = text.split(/\r?\n/).filter(l => /^\s*\|/.test(l) || /\S \| \S/.test(l) || /\S \|\s*$/.test(l)).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(clean));
const isRule = r => r.every(c => /^:?-*:?$/.test(c));
let tasksHdr = null, blkHdr = null; const taskRows = [], blkRows = [];
let mode = null;
for (const r of rows) {
  if (isRule(r) || r.every(c => !c)) continue;
  const low = r.map(c => c.toLowerCase());
  if (low.includes('task') && low.some(c => c.startsWith('cadence'))) { tasksHdr = low; mode = 'tasks'; continue; }
  if (low[0] === 'blocker' && low.some(c => c.startsWith('waiting'))) { blkHdr = low; mode = 'blk'; continue; }
  if (low[0] === 'assignment') { mode = null; continue; }
  // A task row that is short or long by a cell (the writer merged or split a column) is never dropped:
  // keep task, cadence, enabled, last fired and result; verified and blocker become empty (not verified).
  if (mode === 'tasks' && r.length === tasksHdr.length) taskRows.push(r);
  else if (mode === 'tasks' && r.length >= 5 && r.length <= tasksHdr.length + 2) { const k = r.slice(0, 5); while (k.length < tasksHdr.length) k.push(''); taskRows.push(k); }
  else if (mode === 'blk' && r.length === blkHdr.length) blkRows.push(r);
}
if (!tasksHdr || taskRows.length < 8) { console.error(`REFUSED: found ${taskRows.length} task rows (need 8+). Ledger text incomplete or format changed.`); process.exit(1); }
const col = (hdr, name) => hdr.findIndex(c => c.startsWith(name));
const iN = col(tasksHdr, 'task'), iC = col(tasksHdr, 'cadence'), iE = col(tasksHdr, 'enabled'), iL = col(tasksHdr, 'last fired'), iS = col(tasksHdr, 'recorded status'), iB = col(tasksHdr, 'blocker'), iV = col(tasksHdr, 'verified');

const AREAS = [
  ['cards', 'Card Vault', 'card', /card vault|ebay|buy radar/i],
  ['sports', 'Sports Hub', 'basket', /sports[ -]hub/i],
  ['golf', 'Caddie HQ', 'golf', /links improver|caddie|golf/i],
  ['investing', 'Investing', 'chart', /apex|agentic|portfolio|market update/i],
  ['delivery', 'Your updates', 'activity', /relay|brief|heartbeat/i],
  ['apps', 'App health', 'shield', /.*/]
];
const ORDER = ['investing', 'sports', 'cards', 'golf', 'apps', 'delivery'];
const areas = Object.fromEntries(AREAS.map(([id, name, icon]) => [id, { id, name, icon, tasks: [] }]));
const paused = [];
const niceName = raw => {
  return scrub(raw.replace(/\s*\([^)]*\)/g, '')).replace(/^Claude OS\s*[·•-]\s*/i, '').replace(/\s+[·•]\s*$/, '').trim();
};
const observations = new Map();
// Ignore presentation differences before comparing a recurring task.
// Keep account, region and other identity text here, even if omitted from
// the public label. Different schedules and explicit non-ET zones stay apart.
function observationKey(area, rawName, cadence) {
  const name = clean(rawName)
    .replace(/^Claude OS\s*[·•–—-]\s*/i, '')
    .replace(/\s*\(\s*(?:nightly|daily|weekdays?|weekly|monthly|hourly|carried|every \d+ weeks?)\s*\)/gi, ' ')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const schedule = clean(cadence).toLowerCase()
    .replace(/\(\s*et\s*\)|\bet\b/g, '')
    .replace(/\s*[-–—]\s*/g, '-')
    .replace(/\s*([,:])\s*/g, '$1')
    .replace(/\s+/g, ' ').trim();
  return JSON.stringify([area, name, schedule]);
}
for (const r of taskRows) {
  const raw = r[iN]; if (!raw) continue;
  let n = niceName(raw); if (!n) continue;
  const [id, aname] = AREAS.find(a => a[3].test(raw));
  if (n.toLowerCase().startsWith(aname.toLowerCase() + ' ')) n = cap(n.slice(aname.length + 1));
  const en = (r[iE] || 'yes').toLowerCase();
  if (/^(no|paused|off)/.test(en)) { if (!paused.includes(n)) paused.push(n); continue; }
  const lastRaw = scrub(r[iL]), stRaw = (r[iS] || '').toUpperCase(), blk = iB >= 0 ? scrub(r[iB]) : '';
  if (/^one-(shot|off)/i.test(clean(r[iC])) || /^one-(shot|off)/i.test(raw)) continue; // not a recurring task
  // Three separate facts, never merged: l = last fired, s = recorded execution result, v = output verified.
  // s: ok only when the ledger records SUCCEEDED for a run it read. A row the refresh did not re-read
  // ("carried") is Unknown (norec), except that a carried FAILED stays fail until a success is recorded.
  // Older scheduler excerpts can appear at the bottom of a partial sync
  // without the word "carried". A bare READ time does not date that read.
  const readPrefix = /^READ \d{1,2}:\d{2}(?: [AP]M)?(?: ET)?:\s*/i;
  const carried = /\bcarried\b|not re-?read/i.test(lastRaw + ' ' + stRaw) || (partial && readPrefix.test(lastRaw));
  const fired = fireTime(lastRaw.replace(readPrefix, ''));
  const failed = /FAIL|ERROR|TIMED|CANCEL/.test(stRaw);
  const notFired = /^(not yet|not fired yet|never(?: fired)?)$/i.test(lastRaw)
    || (/^(—|-)?$/.test(lastRaw) && /first run/i.test(blk));
  let l, s;
  if (failed) s = 'fail';
  else if (carried) s = 'norec';
  else if (notFired) s = 'new';
  else s = fired && /^SUCCEEDED\b/.test(stRaw) ? 'ok' : 'norec';
  if (s === 'new') { const m = blk.match(/first run ([A-Z][a-z]{2} \d{1,2})/i); l = m ? 'First run ' + m[1] : 'Not yet'; }
  else l = fired?.label || 'Unknown';
  const vRaw = iV >= 0 ? clean(r[iV]) : '';
  // A repo read can confirm that a job produced nothing, or describe an
  // unrelated commit. Neither verifies this run's output.
  const uncertain = /\b(?:carried|partial|unverified|unknown|unrelated|unchanged|missing|unavailable|absent|failed|no|not|nothing|cannot|couldn't|didn't)\b/i;
  const proof = /\bREADBACK\b/i.test(vRaw) && /\b(?:output|published|verified|confirmed|report|deployed|checked|passed)\b/i.test(vRaw);
  const v = !carried && fired && proof && !uncertain.test(vRaw.replace(/\bno errors\b/gi, '')) ? 'yes' : 'no';
  const rm = failed && clean(r[iS]).match(/(?:FAILED|ERROR)[,:]?\s*([a-z][a-z ]{3,38})/);
  const row = { n: n.slice(0, 48), c: cap(scrub(r[iC])).slice(0, 48), l, s, v };
  if (rm) row.r = scrub(rm[1]).slice(0, 40);
  // Match full source identities before display truncation and redaction.
  // Only the rows, never the matching keys, can reach the public file.
  const key = observationKey(id, raw, r[iC]);
  if (!observations.has(key)) observations.set(key, []);
  observations.get(key).push({ id, row, time: fired?.time, carried });
}

// Several versions of one schedule may coexist in a partial ledger. A
// failure without a date is never cleared by guessing the order of rows.
for (const group of observations.values()) {
  group.sort((a, b) => (b.time ?? -1) - (a.time ?? -1));
  const failure = group.find(x => x.row.s === 'fail' && x.time == null)
    || group.find(x => x.row.s === 'fail');
  const unresolved = failure && (failure.time == null ||
    !group.some(x => x.row.s === 'ok' && x.time > failure.time));
  const selected = unresolved ? failure : group[0];
  const peers = group.filter(x => x.time === selected.time || (x.time == null && !x.carried));
  const chosen = { ...selected.row };
  if (!unresolved && peers.some(x => x.row.s !== chosen.s)) chosen.s = 'norec';
  if (peers.some(x => x.row.v === 'no')) chosen.v = 'no';
  areas[selected.id].tasks.push(chosen);
}
const pm = text.match(/^[ \t]*\**Paused(?: or disabled)?:\**[ \t]*(.+)$/im); // the line that starts with it, not a mention inside another sentence
if (pm) for (const p of clean(pm[1]).split(/\.\s+/)[0].replace(/\s*\([^)]*\)/g, '').replace(/\.$/, '').split(/,\s*/)) { const n = niceName(p); if (n && !paused.includes(n)) paused.push(n.slice(0, 48)); }

const blockers = [];
if (blkHdr) {
  const iW = col(blkHdr, 'waiting');
  for (const r of blkRows) {
    const t = scrub(r[0]); if (!t || /^(none|—|-)$/i.test(t)) continue;
    const w = clean(r[iW] || ''); const wl = w.toLowerCase();
    const who = wl.startsWith('jack') ? 'jack' : wl.startsWith('claude') ? 'claude' : wl.startsWith('chatgpt') ? 'chatgpt' : 'third';
    const hint = (w.match(/\(([^)]{1,40})\)/) || [])[1];
    blockers.push({ who, text: t.slice(0, 170), hint: hint ? scrub(hint).slice(0, 40) : '' });
  }
}
const ledger = { asOfISO, partial, areas: ORDER.map(id => areas[id]).filter(a => a.tasks.length), paused, blockers };
const total = ledger.areas.reduce((n, a) => n + a.tasks.length, 0);
const js = `/* AUTO-GENERATED by tools/build-ledger.mjs from the Claudex doc "Operations HQ — Claude task ledger".
   Do not edit by hand. PUBLIC FILE: names, cadence, last-fired, result word, verified yes/no, scrubbed blocker text only. */
window.HQ_LEDGER = ${JSON.stringify(ledger, null, 1)};
`;
fs.writeFileSync(out, js);
const cnt = {}; ledger.areas.forEach(a => a.tasks.forEach(t => cnt[t.s] = (cnt[t.s] || 0) + 1));
console.log(`ledger.js written: as of ${asOfISO}, ${total} tasks ${JSON.stringify(cnt)}, ${paused.length} paused, ${blockers.length} blockers`);
