import { test } from 'node:test';
import assert from 'node:assert/strict';
import mitt from './index.js';
test('ordered typed and wildcard events, symbol and shared map', () => {
 const map = new Map(), {on, emit, all} = mitt(map), s = Symbol(), payload = {};
 const calls = []; on(s, x => calls.push(x)); on(s, x => calls.push(x)); on('*', (t,x) => calls.push([t,x]));
 emit(s,payload); assert.equal(all,map); assert.deepEqual(calls,[payload,payload,[s,payload]]); all.clear(); emit(s,payload); assert.equal(calls.length,3);
});
test('removal, isolation, and snapshot', () => {
 const a = mitt(), b = mitt(), calls=[]; const f=()=>calls.push('f');
 a.on('x',f); a.on('x',f); a.off('x',f); a.off('x',()=>{}); a.emit('x'); assert.deepEqual(calls,['f']);
 a.off('x'); a.on('x',()=>{calls.push('a'); a.off('x',f); a.on('x',()=>calls.push('new'));}); a.on('x',f); a.emit('x'); assert.deepEqual(calls,['f','a','f']);
 a.emit('x'); assert.deepEqual(calls,['f','a','f','a','new']); b.emit('x'); a.emit('X'); assert.equal(calls.length,5);
});
test('exceptions stop delivery', () => { const e=mitt(), err=new Error(), calls=[]; e.on('x',()=>{throw err}); e.on('x',()=>calls.push(1)); e.on('*',()=>calls.push(2)); assert.throws(()=>e.emit('x'), x=>x===err); assert.deepEqual(calls,[]); });
