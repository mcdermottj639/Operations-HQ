// Closes feed cards whose change has shipped, and keeps old cards from leading a room.
import { eastern, findApp, dayText, clock, toMs } from './shared.mjs';

const OLD_HOURS = 48;
const IS_LIVE = /^(?:live|shipped|released)\b/i;
const bare = version => String(version ?? '').trim().replace(/^v/i, '');
const list = value => value == null ? [] : Array.isArray(value) ? value : [value];

/**
 * Knows which builds, versions and notes are in the real apps.
 *
 * It never reads "v336 is lower than v337" as proof: some versions are built and never go out.
 * Proof is one of these: another card already says the build is live, `live[n].shipped` names it
 * (`{ '<build or note id>': 'v399' }`, filled in by HQ), the version was itself released, or the
 * build id is a commit on main that is online.
 */
export function shippedIndex(live, cards = []) {
  const rows = new Map(list(live).map(row => [row.key ?? findApp(row.app)?.key, row]));
  const told = new Map();
  const key = (app, id) => `${app} ${String(id).toLowerCase()}`;
  for (const [app, row] of rows) for (const [id, version] of Object.entries(row.shipped || {})) told.set(key(app, id), bare(version));
  for (const card of cards) {
    const app = findApp(card.app)?.key;
    if (!app || !IS_LIVE.test(card.state ?? '')) continue;
    const version = bare(card.version ?? /\bv\d[\d.]*/.exec(card.state)?.[0]);
    for (const id of [...list(card.build), ...list(card.note)]) if (!told.get(key(app, id))) told.set(key(app, id), version);
  }

  // Returns null, or { version, at } for the release that carried it. Either can be null when unknown.
  return function shippedIn({ app: name, build, version, note }) {
    const app = findApp(name)?.key;
    const row = rows.get(app);
    if (!app) return null;
    const main = row?.main || [];
    const online = row?.liveCommit ? main.findIndex(c => c.sha === row.liveCommit) : -1;
    const released = v => online < 0 ? null : main.slice(online).findLast(c => c.version === bare(v)) || null;
    const answer = v => ({ version: v ? `v${bare(v)}` : null, at: v && row?.liveVersion === `v${bare(v)}` ? row.liveAt : released(v)?.at ?? null });

    for (const id of [...list(build), ...list(note)]) if (told.has(key(app, id))) return answer(told.get(key(app, id)));
    for (const id of list(build)) {
      const place = /^[0-9a-f]{7,40}$/.test(id) && online >= 0 ? main.findIndex(c => c.sha.startsWith(id)) : -1;
      // The release that carried a commit is the first one at or after it.
      if (place >= online && place >= 0) return answer(main.slice(online, place + 1).findLast(c => c.version)?.version);
    }
    if (version && released(version)) return answer(version);
    return null;
  };
}

/**
 * cards: `[{ app, title, state, at, build?, version?, note? }]`. `version` is the release a card is for.
 * live: the answer from liveVersions.
 * Returns the same cards in the same order. Shipped ones become "Live in v399".
 */
export function closeShipped(cards, live, now = Date.now()) {
  const shippedIn = shippedIndex(live, cards);
  return cards.map(card => {
    const hours = (toMs(now) - toMs(card.at)) / 36e5;
    const old = hours > OLD_HOURS;
    const out = { ...card, ageLabel: old ? `${Math.floor(hours / 24)} days old` : null, canLead: hours <= OLD_HOURS };
    const shipped = shippedIn(card);
    if (!shipped) return out;
    const label = shipped.version ? `Live in ${shipped.version}` : 'Live';
    const day = shipped.at && dayText(shipped.at, now);
    const since = !day ? null : day === 'today' ? `since ${clock(eastern(shipped.at).minutes)} today` : `since ${day}`;
    return { ...out, state: 'live', wasState: card.state, label, text: since ? `${label} ${since}` : label };
  });
}

// The card for the top of a room: the newest one that is not old news, or null.
export const leadCard = cards => cards.filter(c => c.canLead).sort((a, b) => toMs(b.at) - toMs(a.at))[0] ?? null;
