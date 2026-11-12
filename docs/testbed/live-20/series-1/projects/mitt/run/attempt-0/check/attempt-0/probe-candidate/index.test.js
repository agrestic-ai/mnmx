import {test} from 'node:test';
import assert from 'node:assert/strict';
import mitt from './index.js';
test('ordered, detached, wildcard, symbols and duplicate removal', () => {
 const map = new Map(), {on, off, emit, all} = mitt(map), calls = [], key = Symbol(), payload = {};
 const fn = p => calls.push(p); on(key, fn); on(key, fn); off(key, fn); on('*', (t,p) => calls.push([t,p])); emit(key,payload);
 assert.equal(all,map); assert.deepEqual(calls,[payload,[key,payload]]); all.clear(); emit(key,payload); assert.equal(calls.length,2);
});
test('snapshot and exception behavior', () => {
 const e = mitt(), calls = []; const b = () => calls.push('b');
 e.on('x', () => {calls.push('a'); e.off('x', b); e.on('x', () => calls.push('c'));}); e.on('x',b); e.emit('x'); assert.deepEqual(calls,['a','b']); e.emit('x'); assert.deepEqual(calls,['a','b','a','c']);
 const error = new Error(); e.on('y', () => {throw error}); e.on('y', () => calls.push('bad')); assert.throws(() => e.emit('y'), x => x === error); assert.ok(!calls.includes('bad'));
});
