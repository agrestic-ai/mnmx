#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "dequal-C01", "goalId": "dequal-core", "entryId": "scalars", "status": "unsupported"}, {"id": "dequal-C02", "goalId": "dequal-core", "entryId": "objects", "status": "unsupported"}, {"id": "dequal-C03", "goalId": "dequal-core", "entryId": "missing", "status": "unsupported"}, {"id": "dequal-C04", "goalId": "dequal-core", "entryId": "arrays", "status": "unsupported"}, {"id": "dequal-C05", "goalId": "dequal-core", "entryId": "dates", "status": "unsupported"}, {"id": "dequal-C06", "goalId": "dequal-core", "entryId": "regexp", "status": "unsupported"}, {"id": "dequal-C07", "goalId": "dequal-core", "entryId": "sets", "status": "unsupported"}, {"id": "dequal-C08", "goalId": "dequal-core", "entryId": "maps", "status": "unsupported"}, {"id": "dequal-C09", "goalId": "dequal-core", "entryId": "binary", "status": "unsupported"}, {"id": "dequal-C10", "goalId": "dequal-core", "entryId": "identity-types", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.dequal;
 const cases=[{id:"dequal-C01",entryId:"scalars",test:async()=>{assert.equal(fn(NaN,NaN),true);assert.equal(fn(0,-0),true);assert.equal(fn(1,'1'),false);assert.equal(fn(null,undefined),false)}},
{id:"dequal-C02",entryId:"objects",test:async()=>{assert.equal(fn({a:1,b:{c:2}},{b:{c:2},a:1}),true)}},
{id:"dequal-C03",entryId:"missing",test:async()=>{assert.equal(fn({a:undefined},{}),false)}},
{id:"dequal-C04",entryId:"arrays",test:async()=>{assert.equal(fn([1,2],[2,1]),false);assert.equal(fn([1],[1,2]),false)}},
{id:"dequal-C05",entryId:"dates",test:async()=>{assert.equal(fn(new Date(2),new Date(2)),true);assert.equal(fn(new Date(2),new Date(3)),false)}},
{id:"dequal-C06",entryId:"regexp",test:async()=>{assert.equal(fn(/a/gi,/a/gi),true);assert.equal(fn(/a/g,/a/i),false)}},
{id:"dequal-C07",entryId:"sets",test:async()=>{assert.equal(fn(new Set([{a:1},2]),new Set([2,{a:1}])),true);assert.equal(fn(new Set([1]),new Set([2])),false)}},
{id:"dequal-C08",entryId:"maps",test:async()=>{assert.equal(fn(new Map([[{a:1},{v:2}],[3,4]]),new Map([[3,4],[{a:1},{v:2}]])),true);assert.equal(fn(new Map([[1,2]]),new Map([[1,3]])),false)}},
{id:"dequal-C09",entryId:"binary",test:async()=>{assert.equal(fn(new Uint8Array([1,2]),new Uint8Array([1,2])),true);assert.equal(fn(new Uint8Array([1,2]).buffer,new Uint8Array([1,3]).buffer),false);assert.equal(fn(new DataView(new Uint8Array([1]).buffer),new DataView(new Uint8Array([1]).buffer)),true)}},
{id:"dequal-C10",entryId:"identity-types",test:async()=>{const f=()=>1;assert.equal(fn(f,f),true);assert.equal(fn(()=>1,()=>1),false);assert.equal(fn([],{}),false)}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"dequal-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"dequal-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
