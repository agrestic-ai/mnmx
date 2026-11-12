import test from 'node:test';
import assert from 'node:assert/strict';
import templite from '../index.js';

test('renders object, array, and nested dot paths', () => {
  const data = { name: 'Ada', users: [{ name: 'Lin' }] };
  assert.equal(templite('Hello {{name}}; {{users.0.name}}!', data), 'Hello Ada; Lin!');
  assert.equal(templite('{{0}}', ['zero']), 'zero');
});

test('trims paths and renders missing and nullish values as empty', () => {
  assert.equal(templite('[{{  user.name  }}][{{missing}}][{{user.absent}}][{{nil}}][{{undef}}]', {
    user: { name: 'Kai' }, nil: null, undef: undefined,
  }), '[Kai][][][][]');
});

test('preserves false and zero; replaces every repeated occurrence', () => {
  assert.equal(templite('{{n}}/{{ok}}/{{n}}', { n: 0, ok: false }), '0/false/0');
});

test('keeps literal line breaks and unmatched braces', () => {
  assert.equal(templite('line 1\n{ open } {{x\ny}} {tail', { x: 'bad' }), 'line 1\n{ open } {{x\ny}} {tail');
});

test('uses ordinary string conversion without HTML escaping', () => {
  assert.equal(templite('{{value}} {{object}}', { value: '<b>&', object: { toString: () => 'custom' } }), '<b>& custom');
});

test('does not mutate template or values and returns unchanged text where applicable', () => {
  const template = 'plain text';
  const values = { x: 'y' };
  assert.equal(templite('', values), '');
  assert.equal(templite(template, values), template);
  assert.equal(templite('{{x}}', values), 'y');
  assert.deepEqual(values, { x: 'y' });
});
