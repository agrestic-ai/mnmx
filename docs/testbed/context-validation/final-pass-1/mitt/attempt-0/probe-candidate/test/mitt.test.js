import test from 'node:test';
import assert from 'node:assert/strict';
import mitt from '../index.js';

test('delivers payload identity synchronously in typed then wildcard order', () => {
  const bus = mitt();
  const payload = { nested: [] };
  const calls = [];
  bus.on('save', value => calls.push(['typed', value]));
  bus.on('*', (type, value) => calls.push(['wild', type, value]));
  const result = bus.emit('save', payload);
  assert.equal(result, undefined);
  assert.deepEqual(calls, [['typed', payload], ['wild', 'save', payload]]);
  assert.equal(calls[0][1], payload);
});

test('supports symbols, case-sensitive names, and unknown events', () => {
  const bus = mitt();
  const symbol = Symbol('event');
  const seen = [];
  bus.on(symbol, value => seen.push(value));
  bus.on('Save', () => seen.push('upper'));
  bus.emit(symbol, 7);
  bus.emit('save', 8);
  assert.deepEqual(seen, [7]);
});

test('off removes one duplicate, or all handlers for a type', () => {
  const bus = mitt();
  const seen = [];
  const handler = () => seen.push('same');
  bus.on('x', handler);
  bus.on('x', handler);
  bus.off('x', handler);
  bus.emit('x');
  assert.deepEqual(seen, ['same']);
  bus.on('x', handler);
  bus.off('x');
  bus.on('y', () => seen.push('y'));
  bus.emit('x');
  bus.emit('y');
  assert.deepEqual(seen, ['same', 'y']);
});

test('uses supplied Map and clear removes registrations', () => {
  const registry = new Map();
  const bus = mitt(registry);
  assert.equal(bus.all, registry);
  bus.on('x', () => {});
  registry.clear();
  assert.equal(registry.size, 0);
  bus.emit('x');
});

test('emitters are independent and methods work detached', () => {
  const first = mitt();
  const second = mitt();
  const seen = [];
  const { on, emit } = first;
  on('x', value => seen.push(value));
  second.emit('x', 'other');
  emit('x', 'first');
  assert.deepEqual(seen, ['first']);
});

test('dispatch snapshots typed handlers when handlers mutate registrations', () => {
  const bus = mitt();
  const seen = [];
  const late = () => seen.push('late');
  const removed = () => seen.push('removed');
  bus.on('x', () => {
    seen.push('first');
    bus.off('x', removed);
    bus.on('x', late);
  });
  bus.on('x', removed);
  bus.emit('x');
  assert.deepEqual(seen, ['first', 'removed']);
  bus.emit('x');
  assert.deepEqual(seen, ['first', 'removed', 'first', 'late']);
});

test('handler exceptions propagate unchanged and stop later delivery', () => {
  const bus = mitt();
  const error = new Error('stop');
  const seen = [];
  bus.on('x', () => { throw error; });
  bus.on('x', () => seen.push('typed later'));
  bus.on('*', () => seen.push('wildcard'));
  assert.throws(() => bus.emit('x'), caught => caught === error);
  assert.deepEqual(seen, []);
});
