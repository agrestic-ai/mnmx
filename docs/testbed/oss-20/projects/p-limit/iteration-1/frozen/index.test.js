import {test} from 'node:test';
import assert from 'node:assert/strict';
import pLimit,{limitFunction} from './index.js';
test('bound, arguments, failure, map and resize',async()=>{assert.throws(()=>pLimit(0),TypeError);const l=pLimit(1);let release;const a=l(()=>new Promise(r=>release=r));const b=l((x)=>x+1,2);assert.equal(l.activeCount,1);assert.equal(l.pendingCount,1);l.concurrency=2;assert.equal(await b,3);release(1);assert.equal(await a,1);await assert.rejects(l(()=>{throw Error('x')}));assert.deepEqual(await l.map(new Set([2,4]),(v,i)=>v+i),[2,5]);assert.equal(await limitFunction((a,b)=>a+b,{concurrency:1})(2,3),5)});
test('clear rejects queued work',async()=>{const l=pLimit({concurrency:1,rejectOnClear:true});let release;const a=l(()=>new Promise(r=>release=r));const b=l(()=>2);await Promise.resolve();l.clearQueue();await assert.rejects(b,{name:'AbortError'});release();await a});
