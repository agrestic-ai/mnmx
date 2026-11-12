import test from 'node:test';
import assert from 'node:assert/strict';
import tinydate from '../index.js';

const date = new Date(2024, 0, 5, 6, 7, 8, 9);

test('formats all eight local calendar and clock tokens', () => {
  assert.equal(tinydate('{YYYY}/{YY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff}')(date),
    '2024/24-01-05 06:07:08.009');
});

test('leaves literal text and unbraced names alone, including empty patterns', () => {
  assert.equal(tinydate('YYYY literal {MM} {HH}')(date), 'YYYY literal 01 06');
  assert.equal(tinydate('')(date), '');
});

test('renders every repeated token and reuses the renderer with its argument', () => {
  const render = tinydate('{DD}/{DD} {HH}',);
  assert.equal(render(date), '05/05 06');
  assert.equal(render(new Date(2030, 10, 21, 19)), '21/21 19');
});

test('throws TypeError for an unknown braced token at render time', () => {
  const render = tinydate('prefix {NOPE}');
  assert.throws(() => render(date), TypeError);
});

test('custom token functions receive the supplied Date and can add tokens', () => {
  const render = tinydate('{weekday}', {
    weekday: supplied => `${supplied.getFullYear()}-${supplied.getDate()}`
  });
  assert.equal(render(date), '2024-5');
});

test('custom functions override built-ins, control padding, and remain per formatter', () => {
  const overridden = tinydate('{MM}', { MM: supplied => String(supplied.getMonth() + 1) });
  const untouched = tinydate('{MM}');
  assert.equal(overridden(date), '1');
  assert.equal(untouched(date), '01');
});

test('omitted date uses current local time', () => {
  const before = new Date();
  const rendered = tinydate('{YYYY}-{MM}-{DD} {HH}:{mm}:{ss}');
  const value = rendered();
  const after = new Date();
  const [ymd, hms] = value.split(' ');
  assert.ok([before, after].some(d =>
    `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` === ymd &&
    `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}` === hms
  ));
});
