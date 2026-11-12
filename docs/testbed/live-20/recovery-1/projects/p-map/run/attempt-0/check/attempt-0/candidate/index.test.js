import {test} from 'node:test';
import assert from 'node:assert/strict';
import pMap,{pMapSkip} from './index.js';
test('ordered bounded mapping, promise values and skip',async()=>{let n=0,max=0;const out=await pMap([Promise.resolve(2),3,4],async(v,i)=>{n++;max=Math.max(n,max);await new Promise(r=>setTimeout(r,5*(3-i)));n--;return i===1?pMapSkip:v+i},{concurrency:2});assert.deepEqual(out,[2,6]);assert.equal(max,2)});
test('errors, abort and async source',async()=>{async function* g(){yield 1;yield 2}assert.deepEqual(await pMap(g(),x=>x*2),[2,4]);const e=Error('bad');await assert.rejects(pMap([1],()=>{throw e}),x=>x===e);await assert.rejects(pMap([0,1],i=>{throw Error(String(i))},{stopOnError:false}),e=>e instanceof AggregateError&&e.errors.map(x=>x.message).join()==='0,1');const c=new AbortController();c.abort(e);await assert.rejects(pMap([1],()=>1,{signal:c.signal}),x=>x===e);await assert.rejects(pMap([],null),TypeError)});
