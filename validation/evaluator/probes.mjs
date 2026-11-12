#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "klona-C01", "goalId": "klona-core", "entryId": "nested", "status": "unsupported"}, {"id": "klona-C02", "goalId": "klona-core", "entryId": "primitives", "status": "unsupported"}, {"id": "klona-C03", "goalId": "klona-core", "entryId": "functions", "status": "unsupported"}, {"id": "klona-C04", "goalId": "klona-core", "entryId": "date", "status": "unsupported"}, {"id": "klona-C05", "goalId": "klona-core", "entryId": "regexp", "status": "unsupported"}, {"id": "klona-C06", "goalId": "klona-core", "entryId": "map", "status": "unsupported"}, {"id": "klona-C07", "goalId": "klona-core", "entryId": "set", "status": "unsupported"}, {"id": "klona-C08", "goalId": "klona-core", "entryId": "typed-array", "status": "unsupported"}, {"id": "klona-C09", "goalId": "klona-core", "entryId": "array-buffer", "status": "unsupported"}, {"id": "klona-C10", "goalId": "klona-core", "entryId": "proto-key", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.klona;
 const cases=[{id:"klona-C01",entryId:"nested",test:async()=>{const x={a:[{b:2}]};const y=fn(x);assert.deepEqual(y,x);assert.notEqual(y,x);assert.notEqual(y.a,x.a);y.a[0].b=9;assert.equal(x.a[0].b,2)}},
{id:"klona-C02",entryId:"primitives",test:async()=>{for(const x of [null,undefined,NaN,0,false,'x'])assert.equal(fn(x),x)}},
{id:"klona-C03",entryId:"functions",test:async()=>{const x=()=>1;assert.equal(fn(x),x)}},
{id:"klona-C04",entryId:"date",test:async()=>{const x=new Date(1234),y=fn(x);assert.equal(+y,+x);assert.notEqual(y,x);assert.ok(y instanceof Date)}},
{id:"klona-C05",entryId:"regexp",test:async()=>{const x=/ab/gi;x.lastIndex=3;const y=fn(x);assert.equal(y.source,x.source);assert.equal(y.flags,x.flags);assert.equal(y.lastIndex,3);assert.notEqual(y,x)}},
{id:"klona-C06",entryId:"map",test:async()=>{const k={id:1},v={x:2},x=new Map([[k,v]]),y=fn(x);assert.ok(y instanceof Map);const [[a,b]]=y;assert.deepEqual(a,k);assert.notEqual(a,k);assert.deepEqual(b,v);assert.notEqual(b,v)}},
{id:"klona-C07",entryId:"set",test:async()=>{const v={x:1},y=fn(new Set([v]));assert.ok(y instanceof Set);assert.deepEqual([...y],[v]);assert.notEqual([...y][0],v)}},
{id:"klona-C08",entryId:"typed-array",test:async()=>{const x=new Uint16Array([12,900]);const y=fn(x);assert.deepEqual(y,x);y[0]=2;assert.equal(x[0],12)}},
{id:"klona-C09",entryId:"array-buffer",test:async()=>{const x=new Uint8Array([2,4]).buffer,y=fn(x);assert.notEqual(x,y);assert.deepEqual(new Uint8Array(y),new Uint8Array(x))}},
{id:"klona-C10",entryId:"proto-key",test:async()=>{const x=JSON.parse('{"__proto__":{"replayPolluted":true}}'),y=fn(x);assert.equal(Object.getPrototypeOf(y),Object.prototype);assert.ok(Object.hasOwn(y,'__proto__'));assert.notEqual(y.__proto__,x.__proto__);assert.equal({}.replayPolluted,undefined)}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"klona-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"klona-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
