#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "mitt-C01", "goalId": "mitt-core", "entryId": "payload", "status": "unsupported"}, {"id": "mitt-C02", "goalId": "mitt-core", "entryId": "wildcard", "status": "unsupported"}, {"id": "mitt-C03", "goalId": "mitt-core", "entryId": "symbols", "status": "unsupported"}, {"id": "mitt-C04", "goalId": "mitt-core", "entryId": "off-one", "status": "unsupported"}, {"id": "mitt-C05", "goalId": "mitt-core", "entryId": "off-all", "status": "unsupported"}, {"id": "mitt-C06", "goalId": "mitt-core", "entryId": "map", "status": "unsupported"}, {"id": "mitt-C07", "goalId": "mitt-core", "entryId": "isolation", "status": "unsupported"}, {"id": "mitt-C08", "goalId": "mitt-core", "entryId": "snapshot", "status": "unsupported"}, {"id": "mitt-C09", "goalId": "mitt-core", "entryId": "throw", "status": "unsupported"}, {"id": "mitt-C10", "goalId": "mitt-core", "entryId": "case-sensitive", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.default;
 const cases=[{id:"mitt-C01",entryId:"payload",test:async()=>{const e=fn(),x={},a=[];e.on('a',v=>{assert.equal(v,x);a.push(1)});e.on('a',()=>a.push(2));e.emit('a',x);assert.deepEqual(a,[1,2])}},
{id:"mitt-C02",entryId:"wildcard",test:async()=>{const e=fn(),a=[];e.on('*',(t,v)=>a.push([t,v]));e.on('a',v=>a.push(v));e.emit('a',7);assert.deepEqual(a,[7,['a',7]])}},
{id:"mitt-C03",entryId:"symbols",test:async()=>{const e=fn(),s=Symbol(),a=[];e.on(s,v=>a.push(v));e.emit(s,4);e.emit('a',5);assert.deepEqual(a,[4])}},
{id:"mitt-C04",entryId:"off-one",test:async()=>{const e=fn();let n=0;const h=()=>n++;e.on('a',h);e.on('a',h);e.off('a',h);e.off('a',()=>{});e.emit('a');assert.equal(n,1)}},
{id:"mitt-C05",entryId:"off-all",test:async()=>{const e=fn();let n=0;e.on('a',()=>n++);e.on('b',()=>n++);e.off('a');e.off('missing');e.emit('a');e.emit('b');assert.equal(n,1)}},
{id:"mitt-C06",entryId:"map",test:async()=>{let n=0;const m=new Map([['a',[()=>n++]]]),e=fn(m);assert.equal(e.all,m);e.emit('a');m.clear();e.emit('a');assert.equal(n,1)}},
{id:"mitt-C07",entryId:"isolation",test:async()=>{const a=fn(),b=fn();let n=0;const {on,emit}=a;on('a',()=>n++);b.emit('a');emit('a');assert.equal(n,1);assert.notEqual(a.all,b.all)}},
{id:"mitt-C08",entryId:"snapshot",test:async()=>{const e=fn(),a=[],h=()=>a.push('old'),k=()=>a.push('new');e.on('a',()=>{e.off('a',h);e.on('a',k)});e.on('a',h);e.emit('a');assert.deepEqual(a,['old']);e.emit('a');assert.deepEqual(a,['old','new'])}},
{id:"mitt-C09",entryId:"throw",test:async()=>{const e=fn(),err=new Error('x');let n=0;e.on('a',()=>{throw err});e.on('a',()=>n++);assert.throws(()=>e.emit('a'),x=>x===err);assert.equal(n,0)}},
{id:"mitt-C10",entryId:"case-sensitive",test:async()=>{const e=fn();let n=0;e.on('A',()=>n++);e.emit('a');e.emit('unknown');e.emit('A');assert.equal(n,1)}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"mitt-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"mitt-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
