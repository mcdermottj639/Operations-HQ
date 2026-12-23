// The one list of things only Jack can answer, with a true count.
import { findApp, plain } from './shared.mjs';
import { shippedIndex } from './close-stale.mjs';

const KIND = { desk: 'check', check: 'check', note: 'check', review: 'review', permission: 'permission' };

// What each answer does. A release review is the only one that lets something go live.
const ANSWERS = {
  check: { looksGood: 'Marks this done and tells the team it passed.', needsWork: 'Opens a note so you can say what to fix.' },
  review: { looksGood: 'Says this can go live in the real app.', needsWork: 'Sends it back with your note. The real app stays as it is.' },
  permission: { looksGood: 'Says yes to this one change.', needsWork: 'Says no. Nothing changes.' }
};
const RANK = { check: 1, review: 2, permission: 3 };

const list = value => value == null ? [] : Array.isArray(value) ? value : [value];
const JACK = /^(?:jack|you)$/i;
const NEEDS_JACK = /\b(?:your ok|needs you|waiting on (?:you|jack))\b/i;
const ANSWERED = /^(?:done|answered|withdrawn|checked|approved|closed)\b/i;
const sentence = item => plain(String(item.ask ?? item.title ?? item.text ?? '')
  .replace(/^(?:update|needs your ok|waiting on you)\s*[·:–—-]\s*/i, '').split(/(?<=[.!?])\s/)[0]);

function whyNot(item, kind, shippedIn) {
  if (item.done || ANSWERED.test(item.state ?? '')) return 'already answered';
  const owner = item.owner ?? item.who;
  // A note starts out with the team. It is Jack's only once the reply asks him for something.
  if (owner ? !JACK.test(owner) : item.source === 'note' && !NEEDS_JACK.test(item.state ?? '')) return 'with the team';
  if (!kind || !sentence(item)) return 'only status';
  // A note's version and build say where it was written, not what answered it.
  const shipped = shippedIn(item.source === 'note' ? { app: item.app, note: item.note ?? item.id } : item);
  return shipped ? `already live${shipped.version ? ` in ${shipped.version}` : ''}` : null;
}

function testKey(item) {
  const app = findApp(item.app);
  if (!app) return null;
  const part = String(item.test ?? item.app).toLowerCase().replace('golf+', 'golfplus').replace('play links', 'links');
  return app.tests.find(t => t === part || t.endsWith(`/${part}`)) ?? app.tests[0];
}

/**
 * items: `[{ source, id, app, ask, test?, build?, version?, note?, owner?, state?, kind?, done? }]`
 *   source  'desk', 'note', 'review' or 'permission'. Anything else needs a `kind` to count.
 *   ask     one plain sentence, or question. `title` or the first sentence of `text` is used without it.
 * live, cards: what liveVersions answered and the feed cards, so shipped items drop off.
 * Returns `{ total, items, dropped }`. Use `total` for every badge.
 */
export function waitingOnJack(items, live = [], cards = []) {
  const shippedIn = shippedIndex(live, cards);
  const dropped = [];
  const groups = [];

  for (const item of items) {
    const kind = item.kind === 'status' ? null : KIND[item.kind] ?? KIND[item.source];
    const why = whyNot(item, kind, shippedIn);
    const ask = sentence(item);
    if (why) {
      dropped.push({ id: item.id ?? null, ask, why });
      continue;
    }
    const app = findApp(item.app);
    const place = app?.key ?? String(item.app ?? '');
    // The same question counts once: same note, same words in the same app, or same build under review.
    const notes = [...list(item.note), ...(item.source === 'note' ? list(item.id) : [])];
    const keys = [...notes.map(n => `note ${n}`), `ask ${place} ${ask.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`];
    const builds = list(item.build).map(b => `${place} ${b}`);
    const row = { kind, ask, item, app, keys, builds };
    const same = groups.filter(g => g.some(o => o.keys.some(k => keys.includes(k))
      || (o.kind === 'review' || kind === 'review') && o.builds.some(b => builds.includes(b))));
    for (const g of same) groups.splice(groups.indexOf(g), 1);
    groups.push([...same.flat(), row]);
  }

  const out = groups.map(group => {
    const lead = group.reduce((a, b) => RANK[b.kind] > RANK[a.kind] ? b : a);
    const source = group.find(r => r.item.test) ?? lead;
    return {
      id: lead.item.id ?? null, app: lead.app?.app ?? lead.item.app ?? null, kind: lead.kind, ask: lead.ask,
      test: testKey(source.item), url: lead.app?.url ?? null, ...ANSWERS[lead.kind],
      from: [...new Set(group.map(r => r.item.source ?? r.item.kind))], ids: group.map(r => r.item.id ?? null)
    };
  });
  return { total: out.length, items: out, dropped };
}
