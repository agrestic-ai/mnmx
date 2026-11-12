import test from 'node:test';
import assert from 'node:assert/strict';
import rosetta from '../index.js';

test('locale query/set, shallow merge, and live tables', () => {
  const r = rosetta();
  assert.equal(r.locale(), '');
  assert.equal(r.set('en', { nested: { a: 1 }, old: true }), undefined);
  const live = r.table('en');
  r.set('en', { nested: { b: 2 }, added: 3 });
  assert.equal(r.table('en'), live);
  assert.deepEqual(live, { nested: { b: 2 }, old: true, added: 3 });
  assert.equal(r.table('missing'), undefined);
  assert.equal(r.locale('en'), 'en');
  assert.equal(r.locale(false), 'en');
});

test('instances without initial dictionaries are isolated', () => {
  const a = rosetta();
  const b = rosetta();
  a.set('en', { hello: 'A' });
  a.locale('en');
  b.locale('en');
  assert.equal(a.t('hello'), 'A');
  assert.equal(b.t('hello'), '');
});

test('translation supports selected and explicit locales and nested key paths', () => {
  const r = rosetta({ en: { greet: 'Hi { user.name } ({n})', rows: ['zero', 'one'] }, fr: { greet: 'Salut' } });
  r.locale('en');
  assert.equal(r.t('greet', { user: { name: 'Ada' }, n: 0 }), 'Hi Ada (0)');
  assert.equal(r.t(['rows', 1]), 'one');
  assert.equal(r.t('greet', {}, 'fr'), 'Salut');
  assert.equal(r.locale(), 'en');
});

test('missing and null interpolation values become empty; false and zero remain', () => {
  const r = rosetta({ en: { line: '{missing}|{nil}|{zero}|{no}' } });
  r.locale('en');
  assert.equal(r.t('line', { nil: null, zero: 0, no: false }), '||0|false');
  assert.equal(r.t('absent'), '');
  assert.equal(rosetta().t('absent'), '');
});

test('callbacks receive params by identity and non-string values pass through', () => {
  const params = { x: 1 };
  const callback = (received) => received;
  const values = { en: { callback, zero: 0, no: false, nil: null, object: { x: 1 } } };
  const r = rosetta(values);
  r.locale('en');
  assert.equal(r.t('callback', params), params);
  assert.equal(r.t('zero'), 0);
  assert.equal(r.t('no'), false);
  assert.equal(r.t('nil'), null);
  assert.equal(r.t('object'), values.en.object);
});
