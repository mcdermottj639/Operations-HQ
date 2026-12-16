import assert from 'node:assert';
import test from 'node:test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const assess = require('../freshness.js');

const AM = '2026-11-23T06:59:00-05:00'; // Monday
const PM = '2026-11-23T18:58:00-05:00';

test('weekday afternoon keeps the morning publish and drops pre-market OK', () => {
  const r = assess(Date.parse('2026-11-23T14:26:00-05:00'), AM);
  assert.equal(r.missed, false);
  assert.ok(r.demote.includes('Portfolio dashboard refresh'));
  assert.ok(r.demote.includes('Agentic executor'));
  assert.ok(r.demote.includes('Apex targets copy · Mondays'));
  assert.ok(r.demote.includes('Morning brief'));
});

test('an optional evening snapshot can cover market activity', () => {
  const r = assess(Date.parse('2026-11-23T21:30:00-05:00'), PM);
  assert.equal(r.missed, false);
  assert.deepEqual(r.demote, []);
});

test('evening does not require a second publish and still demotes pre-market OK', () => {
  const r = assess(Date.parse('2026-11-23T21:30:00-05:00'), AM);
  assert.equal(r.missed, false);
  assert.equal(r.missedLabel, '');
  assert.ok(r.demote.includes('Agentic executor'));
});

test('7:00 AM does not demote tasks that have not fired', () => {
  const r = assess(Date.parse('2026-11-23T07:00:00-05:00'), AM);
  assert.equal(r.missed, false);
  assert.deepEqual(r.demote, []);
});

test('7:20 AM demotes the scan only', () => {
  const r = assess(Date.parse('2026-11-23T07:20:00-05:00'), AM);
  assert.equal(r.missed, false);
  assert.deepEqual(r.demote, ['Apex morning scan']);
});

test('Saturday does not apply the market rule', () => {
  const r = assess(Date.parse('2026-11-21T15:00:00-05:00'), '2026-11-21T06:59:00-05:00');
  assert.equal(r.missed, false);
  assert.deepEqual(r.demote, []);
});

test('before 7:10 either snapshot since yesterday’s morning sync counts', () => {
  assert.equal(assess(Date.parse('2026-11-24T06:00:00-05:00'), '2026-11-23T18:55:00-05:00').missed, false);
  assert.equal(assess(Date.parse('2026-11-24T06:00:00-05:00'), AM).missed, false);
});

test('Tuesday does not demote the Monday-only copy', () => {
  const r = assess(Date.parse('2026-11-24T09:00:00-05:00'), '2026-11-24T06:59:00-05:00');
  assert.equal(r.demote.includes('Apex targets copy · Mondays'), false);
  assert.equal(r.demote.includes('Portfolio dashboard refresh'), true);
});

test('a snapshot after the first fire is still proof of that fire', () => {
  const r = assess(Date.parse('2026-11-23T14:26:00-05:00'), '2026-11-23T11:05:00-05:00');
  assert.equal(r.demote.includes('Portfolio dashboard refresh'), false);
  assert.equal(r.demote.includes('Agentic executor'), false);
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
