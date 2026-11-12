import mitt from './index.js';
import assert from 'node:assert/strict';
const map = new Map(), e = mitt(map), other = mitt(), calls = [], payload = {}, type = Symbol();
const a = x => { calls.push(['a', x]); e.off(type, b); e.on(type, c); }, b = x => calls.push(['b', x]), c = x => calls.push(['c', x]);
e.on(type, a); e.on(type, b); e.on('*', (t,x) => calls.push([t,x])); const {emit} = e; emit(type,payload); assert.deepEqual(calls, [['a',payload],['b',payload],[type,payload]]); calls.length=0; emit(type,payload); assert.deepEqual(calls, [['a',payload],['c',payload],[type,payload]]);
let n=0; const f=()=>n++; e.on('x',f); e.on('x',f); e.off('x',f); e.emit('x'); assert.equal(n,1); e.off('x'); e.emit('x'); assert.equal(n,1); assert.equal(e.all,map); map.clear(); assert.equal(map.size,0); assert.equal(other.all.size,0);
const err=new Error(); e.on('z',()=>{throw err}); e.on('z',()=>assert.fail()); assert.throws(()=>e.emit('z'), x=>x===err);
