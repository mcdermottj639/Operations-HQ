import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const converter = fileURLToPath(new URL('./build-ledger.mjs', import.meta.url));
const header = 'Task | Cadence (ET) | Enabled | Last fired (ET) | Recorded status | Verified output | Blocker | Waiting on';
const task = (name, fired, status, proof = 'Output published (READBACK)', cadence = 'daily') =>
  [name, cadence, 'yes', fired, status, proof, '—', '—'].join(' | ');
const padding = Array.from({ length: 8 }, (_, i) => task('Reference ' + i, 'Dec 14 5:00 PM', 'no record', '—'));

function run(rows, { asOf = '2026-12-16 6:58 AM', note = '', tail = '', markdown = false, invalid = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-ledger-'));
  try {
    const lines = [header, ...padding, ...rows].map(s => markdown ? '| ' + s + ' |' : s);
    const input = ['Ledger as of ' + asOf + ' ET', note, ...lines, tail].join('\n');
    fs.writeFileSync(path.join(dir, 'input'), input);
    const proc = spawnSync(process.execPath, [converter, 'input'], { cwd: dir, encoding: 'utf8' });
    const file = path.join(dir, 'ledger.js');
    if (invalid) {
      assert.notEqual(proc.status, 0);
      assert.match(proc.stderr, /REFUSED/);
      assert.equal(fs.existsSync(file), false);
      return;
    }
    assert.equal(proc.status, 0, proc.stderr);
    const ledger = JSON.parse(fs.readFileSync(file, 'utf8').split('window.HQ_LEDGER = ')[1].trim().slice(0, -1));
    const tasks = ledger.areas.flatMap(a => a.tasks).filter(t => !t.n.startsWith('Reference'));
    return { ...ledger, tasks };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const partial = { note: 'How this refresh was made: PARTIAL. Remaining rows carried.' };
test('partial ledger counts an older snapshot and its current replacement once, in either order', () => {
  const rows = [
    task('Card Vault lab', 'Dec 15 10:23 PM', 'FAILED, usage limit reached (SCHEDULER)', 'No lab output. Main moved (READBACK)'),
    task('Card Vault lab', 'READ 6:58 PM: Dec 14 2:20 PM (fired 2:20 PM ET)', 'SUCCEEDED'),
    task('Claudex sync', 'Dec 16 6:55 AM (this run)', 'running', 'PARTIAL. Files read (READBACK)'),
    task('Claude OS · Claudex sync', 'Dec 14 6:55 PM (this run)', 'in progress', '—'),
    task('Study', 'Dec 16 1:13 AM', 'SUCCEEDED (SCHEDULER)', 'Output not checked'),
    task('Study', 'READ 6:58 PM: not fired yet (created Dec 14 2:25 PM ET)', 'no record'),
    task('Daily score', 'READ 6:58 PM: Dec 14 4:52 PM (fired 4:52:34 PM ET)', 'SUCCEEDED')
  ];
  for (const order of [rows, [...rows].reverse()]) {
    const { tasks } = run(order, partial);
    assert.equal(tasks.length, 4);
    const byName = Object.fromEntries(tasks.map(t => [t.n, t]));
    assert.equal(byName.Lab.s, 'fail');
    assert.equal(byName.Lab.r, 'usage limit reached');
    assert.equal(byName['Claudex sync'].l, 'Dec 16 6:55 AM');
    assert.equal(byName.Study.s, 'ok');
    assert.equal(byName['Daily score'].s, 'norec');
    assert.equal(byName['Daily score'].l, 'Dec 14 4:52 PM');
    assert.ok(tasks.every(t => t.v === 'no'));
  }
});

test('only a strictly later, dated, non-carried success clears a recorded failure', () => {
  const { tasks } = run([
    task('Older', 'Dec 15 7:00 PM', 'SUCCEEDED'),
    task('Older', 'Dec 16 2:00 AM', 'FAILED (carried)'),
    task('Tie', 'Dec 15 7:00 PM', 'FAILED'),
    task('Tie', 'Dec 15 7:00 PM', 'SUCCEEDED'),
    task('Missing', 'Unknown', 'FAILED'),
    task('Missing', 'Dec 15 7:00 PM', 'SUCCEEDED'),
    task('Unconfirmed', 'Dec 14 11:00 PM', 'FAILED'),
    task('Unconfirmed', 'Dec 15 7:00 PM', 'SUCCEEDED (carried)'),
    task('No result', 'Dec 14 11:00 PM', 'FAILED'),
    task('No result', 'Dec 15 7:00 PM', 'no record'),
    task('Recovered', 'Dec 15 7:00 PM', 'SUCCEEDED'),
    task('Recovered', 'Dec 14 11:00 PM', 'FAILED')
  ], { markdown: true });
  assert.equal(tasks.length, 6);
  assert.deepEqual(tasks.map(t => t.s), ['fail', 'fail', 'fail', 'fail', 'fail', 'ok']);
  assert.equal(tasks.at(-1).l, 'Dec 15 7:00 PM');
});

test('output, fire time, and success are separate facts', () => {
  const { tasks } = run([
    task('Task A', 'Dec 14 3:00 PM (carried)', 'SUCCEEDED'),
    task('Task B', 'Dec 14 3:00 PM', 'no record'),
    task('Task C', 'Dec 14 3:00 PM', 'SUCCEEDED', 'Portfolio file (READBACK, carried)'),
    task('Task D', 'Dec 14 3:00 PM', 'SUCCEEDED', 'Not re-checked (READBACK)'),
    task('Task E', 'Dec 14 3:00 PM', 'SUCCEEDED', 'No lab output. Other release (READBACK)'),
    task('Task F', 'Dec 14 3:00 PM', 'not succeeded', '—'),
    task('Task G', 'Dec 14 3:00 PM', 'SUCCEEDED', 'Report (READBACK)'),
    'Task H | daily | yes | Dec 14 3:00 PM | FAILED | missing cells',
    task('Task I', 'Dec 14 3:00 PM', 'FAILED', 'Main moved (READBACK)'),
    task('Task J', '—', 'no record'),
    task('Task K', 'not fired yet', 'no record'),
    task('Task L', 'Dec 14 3:00 PM', 'SUCCEEDED'),
    task('Task L', 'Dec 14 3:00 PM', 'SUCCEEDED', 'Output not checked')
  ]);
  assert.deepEqual(tasks.map(t => [t.s, t.v]), [
    ['norec', 'no'], ['norec', 'yes'], ['ok', 'no'], ['ok', 'no'],
    ['ok', 'no'], ['norec', 'no'], ['ok', 'yes'], ['fail', 'no'],
    ['fail', 'no'], ['norec', 'no'], ['new', 'no'], ['ok', 'no']
  ]);
});

test('unrelated schedules remain separate and pause history cannot leak extra sentences', () => {
  const { tasks, paused } = run([
    task('Caddie HQ lab', 'Dec 14 3:00 PM', 'SUCCEEDED'),
    task('Sports Hub lab', 'Dec 14 3:00 PM', 'SUCCEEDED'),
    task('Sports Hub lab', 'Dec 14 3:00 PM', 'SUCCEEDED', '—', 'Mon'),
    task('Cleanup', 'Dec 14 3:00 PM', 'SUCCEEDED', '—', 'one-shot'),
    task('Inactive', 'Dec 14 3:00 PM', 'SUCCEEDED').replace('| yes |', '| off |')
  ], { tail: 'Paused: Inactive, Other (carried). Also off, READ 6:58 PM: retired job, SUCCEEDED in 16 seconds.' });
  assert.equal(tasks.length, 3);
  assert.deepEqual(paused, ['Inactive', 'Other']);
});

test('a January recovery supersedes December, while future or invalid fires do not count', () => {
  const { tasks, asOfISO } = run([
    task('Recovery', 'Dec 31 11:59 PM', 'FAILED'),
    task('Recovery', 'Jan 1 12:02 AM', 'SUCCEEDED'),
    task('Future', 'Jan 1 8:00 AM', 'SUCCEEDED'),
    task('Invalid', 'Jan 32 9:00 PM', 'SUCCEEDED'),
    task('Fragment', 'not recorded (next slot Jan 1 1:00 AM)', 'SUCCEEDED')
  ], { asOf: '2027-01-01 6:58 AM' });
  assert.equal(asOfISO, '2027-01-01T06:58:00-05:00');
  assert.equal(tasks[0].s, 'ok');
  assert.equal(tasks[0].l, 'Jan 1 12:02 AM');
  assert.ok(tasks.slice(1).every(t => t.s === 'norec' && t.v === 'no' && t.l === 'Unknown'));
});

test('Eastern timestamps use the hour of the sync and reject invalid dates or DST gaps', () => {
  assert.equal(run([], { asOf: '2026-03-08 1:55 AM' }).asOfISO, '2026-03-08T01:55:00-05:00');
  const gap = run([task('Spring', 'Mar 8 2:15 AM', 'SUCCEEDED')], { asOf: '2026-03-08 18:58' });
  assert.equal(gap.asOfISO, '2026-03-08T18:58:00-04:00');
  assert.equal(gap.tasks[0].s, 'norec');
  for (const asOf of ['2026-03-08 2:10 AM', '2026-02-30 1:10 PM', '2026-12-16 13:10 PM']) {
    run([], { asOf, invalid: true });
  }
});

test('a partial refresh is marked independently of the task results', () => {
  assert.equal(run([], partial).partial, true);
  assert.equal(run([]).partial, false);
});

test('display annotations and time-zone spelling cannot split a recurring task', () => {
  const rows = [
    task('Card Vault lab (nightly)', 'Dec 15 10:23 PM', 'FAILED', '—', 'Nightly 10:23 PM'),
    task('Card Vault lab', 'Dec 16 1:10 AM', 'SUCCEEDED', '—', 'Nightly 10:23 PM'),
    task('Sports Hub lab', 'Dec 14 10:52 PM', 'SUCCEEDED', '—', 'Nightly 10:52 PM ET'),
    task('Sports Hub lab', 'Dec 15 10:52 PM', 'FAILED', '—', 'nightly   10:52 PM'),
    task('Claude OS · Weekly sync (weekly)', 'Dec 15 5:00 PM', 'FAILED', '—', 'Mon–Fri 5:00 PM (ET)'),
    task('Weekly sync', 'Dec 14 5:00 PM', 'SUCCEEDED', '—', 'Mon - Fri 5:00 PM')
  ];
  for (const list of [rows, [...rows].reverse()]) {
    const { tasks } = run(list, partial);
    assert.equal(tasks.length, 3);
    assert.equal(tasks.filter(t => t.s === 'ok').length, 1);
    assert.equal(tasks.find(t => t.s === 'ok').l, 'Dec 16 1:10 AM');
    assert.equal(tasks.filter(t => t.s === 'fail').length, 2);
  }
});

test('different clock times, explicit other zones and task identities stay separate', () => {
  const cases = [
    ['Monitor', 'Daily 7:00 AM ET'], ['Monitor', 'Daily 7:00 AM UTC'],
    ['Monitor', 'Daily 8:00 AM ET'], ['Monitor (east)', 'Daily 7:00 AM'],
    ['Monitor (west)', 'Daily 7:00 AM'], ['Monitor (east)', 'Fri 7:00 AM'],
    ['Monitor ' + 'a'.repeat(50) + 'b', 'Daily 7:00 AM'],
    ['Monitor ' + 'a'.repeat(50) + 'c', 'Daily 7:00 AM']
  ];
  const { tasks } = run(cases.map(([name, cadence]) => task(name, 'Dec 14 1:00 AM', 'FAILED', '—', cadence)));
  assert.equal(tasks.length, cases.length);
});

test('no errors can accompany positive proof, but missing or failed output cannot', () => {
  const { tasks } = run([
    task('A', 'Dec 15 8:00 PM', 'SUCCEEDED', 'Report published (READBACK), no errors'),
    task('B', 'Dec 15 8:00 PM', 'SUCCEEDED', 'Output missing (READBACK), no errors'),
    task('C', 'Dec 15 8:00 PM', 'SUCCEEDED', 'Report check failed (READBACK)'),
    task('D', 'Dec 15 8:00 PM', 'SUCCEEDED', 'No errors (READBACK)')
  ]);
  assert.deepEqual(tasks.map(t => t.v), ['yes','no','no','no']);
});
