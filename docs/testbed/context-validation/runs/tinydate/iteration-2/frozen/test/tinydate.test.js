import test from 'node:test';
import assert from 'node:assert/strict';
import tinydate from '../index.js';

test('formats every local date and time field and repeats tokens', () => {
  const render = tinydate('{YYYY}-{YY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff} {MM}');
  assert.equal(render(new Date(2004, 0, 2, 3, 4, 5, 6)), '2004-04-01-02 03:04:05.006 01');
  assert.equal(render(new Date(1999, 11, 31, 23, 59, 58, 900)), '1999-99-12-31 23:59:58.900 12');
});

test('preserves literals and empty templates', () => {
  const date = new Date(2024, 5, 1);
  assert.equal(tinydate('YYYY} — {YYYY} / MM')(date), 'YYYY} — 2024 / MM');
  assert.equal(tinydate('')(date), '');
});

test('unknown and inherited tokens throw during rendering', () => {
  const render = tinydate('{notKnown}');
  assert.throws(() => render(new Date()), TypeError);
  assert.throws(() => tinydate('{toString}')(new Date()), TypeError);
  assert.equal(tinydate('{toString}', { toString: () => 'custom' })(new Date()), 'custom');
});

test('custom tokens receive the actual date and overrides stay isolated', () => {
  const date = new Date(2023, 8, 17);
  let seen;
  const custom = tinydate('{YYYY}/{weekday}', {
    YYYY: d => { seen = d; return d.getFullYear() + 1; },
    weekday: d => d.getDay(),
  });
  const plain = tinydate('{YYYY}');
  assert.equal(custom(date), `2024/${date.getDay()}`);
  assert.equal(seen, date);
  assert.equal(plain(date), '2023');
});

test('omitted date uses the current local time', () => {
  const render = tinydate('{YYYY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff}');
  const before = Date.now();
  const actual = render();
  const after = Date.now();
  const possibilities = new Set();
  for (let time = before; time <= after; time++) possibilities.add(render(new Date(time)));
  assert.ok(possibilities.has(actual));
});
