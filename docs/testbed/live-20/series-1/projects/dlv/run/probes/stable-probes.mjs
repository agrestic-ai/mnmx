#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "dlv-C01", "goalId": "dlv-core", "entryId": "nested", "status": "unsupported"}, {"id": "dlv-C02", "goalId": "dlv-core", "entryId": "array-path", "status": "unsupported"}, {"id": "dlv-C03", "goalId": "dlv-core", "entryId": "missing", "status": "unsupported"}, {"id": "dlv-C04", "goalId": "dlv-core", "entryId": "undefined", "status": "unsupported"}, {"id": "dlv-C05", "goalId": "dlv-core", "entryId": "falsy", "status": "unsupported"}, {"id": "dlv-C06", "goalId": "dlv-core", "entryId": "null-root", "status": "unsupported"}, {"id": "dlv-C07", "goalId": "dlv-core", "entryId": "reference", "status": "unsupported"}, {"id": "dlv-C08", "goalId": "dlv-core", "entryId": "empty-path", "status": "unsupported"}, {"id": "dlv-C09", "goalId": "dlv-core", "entryId": "invalid-path", "status": "unsupported"}, {"id": "dlv-C10", "goalId": "dlv-core", "entryId": "no-default", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.default;
 const cases=[{id:"dlv-C01",entryId:"nested",test:async()=>{assert.equal(fn({a:{b:7}},'a.b'),7)}},
{id:"dlv-C02",entryId:"array-path",test:async()=>{assert.equal(fn({'a.b':[8]},['a.b',0]),8)}},
{id:"dlv-C03",entryId:"missing",test:async()=>{assert.equal(fn({},'a.b','fallback'),'fallback')}},
{id:"dlv-C04",entryId:"undefined",test:async()=>{assert.equal(fn({x:undefined},'x',9),9)}},
{id:"dlv-C05",entryId:"falsy",test:async()=>{for(const x of [null,false,0,'']) assert.equal(fn({x},'x',9),x)}},
{id:"dlv-C06",entryId:"null-root",test:async()=>{assert.equal(fn(null,'a',4),4); assert.equal(fn({a:null},'a.b',5),5)}},
{id:"dlv-C07",entryId:"reference",test:async()=>{const a={}; assert.equal(fn({a},'a'),a)}},
{id:"dlv-C08",entryId:"empty-path",test:async()=>{const a={x:1};assert.equal(fn(a,[]),a)}},
{id:"dlv-C09",entryId:"invalid-path",test:async()=>{assert.throws(()=>fn({},undefined,4),TypeError)}},
{id:"dlv-C10",entryId:"no-default",test:async()=>{assert.equal(fn({},'x'),undefined)}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"dlv-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"dlv-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
