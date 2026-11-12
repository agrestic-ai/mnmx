#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "dset-C01", "goalId": "dset-core", "entryId": "nested", "status": "unsupported"}, {"id": "dset-C02", "goalId": "dset-core", "entryId": "arrays", "status": "unsupported"}, {"id": "dset-C03", "goalId": "dset-core", "entryId": "array-path", "status": "unsupported"}, {"id": "dset-C04", "goalId": "dset-core", "entryId": "preserve", "status": "unsupported"}, {"id": "dset-C05", "goalId": "dset-core", "entryId": "replace", "status": "unsupported"}, {"id": "dset-C06", "goalId": "dset-core", "entryId": "overwrite", "status": "unsupported"}, {"id": "dset-C07", "goalId": "dset-core", "entryId": "reference", "status": "unsupported"}, {"id": "dset-C08", "goalId": "dset-core", "entryId": "unsafe", "status": "unsupported"}, {"id": "dset-C09", "goalId": "dset-core", "entryId": "empty-path", "status": "unsupported"}, {"id": "dset-C10", "goalId": "dset-core", "entryId": "falsy", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.dset;
 const cases=[{id:"dset-C01",entryId:"nested",test:async()=>{const o={};assert.equal(fn(o,'a.b',3),undefined);assert.deepEqual(o,{a:{b:3}})}},
{id:"dset-C02",entryId:"arrays",test:async()=>{const o={};fn(o,'a.0.b',2);assert.deepEqual(o,{a:[{b:2}]})}},
{id:"dset-C03",entryId:"array-path",test:async()=>{const o={};fn(o,['a',0],4);assert.deepEqual(o,{a:[4]})}},
{id:"dset-C04",entryId:"preserve",test:async()=>{const a={x:1};const o={a,z:3};fn(o,'a.y',2);assert.equal(o.a,a);assert.deepEqual(o,{a:{x:1,y:2},z:3})}},
{id:"dset-C05",entryId:"replace",test:async()=>{const o={a:1};fn(o,'a.b',2);assert.deepEqual(o,{a:{b:2}})}},
{id:"dset-C06",entryId:"overwrite",test:async()=>{const o={a:{x:1}};fn(o,'a',{y:2});assert.deepEqual(o,{a:{y:2}})}},
{id:"dset-C07",entryId:"reference",test:async()=>{const x={};const o={};fn(o,'a',x);assert.equal(o.a,x)}},
{id:"dset-C08",entryId:"unsafe",test:async()=>{for(const k of ['__proto__','constructor','prototype']) {const o={};fn(o,[k,'replayPolluted'],true);assert.deepEqual(o,{});assert.equal({}.replayPolluted,undefined)}}},
{id:"dset-C09",entryId:"empty-path",test:async()=>{const o={x:1};fn(o,[],9);assert.deepEqual(o,{x:1})}},
{id:"dset-C10",entryId:"falsy",test:async()=>{const o={};for(const [k,v] of [['n',null],['u',undefined],['f',false]])fn(o,k,v);assert.deepEqual(o,{n:null,u:undefined,f:false})}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"dset-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"dset-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
