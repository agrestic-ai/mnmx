#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "flattie-C01", "goalId": "flattie-core", "entryId": "nested", "status": "unsupported"}, {"id": "flattie-C02", "goalId": "flattie-core", "entryId": "arrays", "status": "unsupported"}, {"id": "flattie-C03", "goalId": "flattie-core", "entryId": "glue", "status": "unsupported"}, {"id": "flattie-C04", "goalId": "flattie-core", "entryId": "nullish", "status": "unsupported"}, {"id": "flattie-C05", "goalId": "flattie-core", "entryId": "keep-nullish", "status": "unsupported"}, {"id": "flattie-C06", "goalId": "flattie-core", "entryId": "holes", "status": "unsupported"}, {"id": "flattie-C07", "goalId": "flattie-core", "entryId": "leaves", "status": "unsupported"}, {"id": "flattie-C08", "goalId": "flattie-core", "entryId": "empty", "status": "unsupported"}, {"id": "flattie-C09", "goalId": "flattie-core", "entryId": "invalid-root", "status": "unsupported"}, {"id": "flattie-C10", "goalId": "flattie-core", "entryId": "mutation", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.flattie;
 const cases=[{id:"flattie-C01",entryId:"nested",test:async()=>{assert.deepEqual(fn({a:{b:2},c:3}),{'a.b':2,c:3})}},
{id:"flattie-C02",entryId:"arrays",test:async()=>{assert.deepEqual(fn([{a:2},[3]]),{'0.a':2,'1.0':3})}},
{id:"flattie-C03",entryId:"glue",test:async()=>{assert.deepEqual(fn({a:{b:1}},'::'),{'a::b':1})}},
{id:"flattie-C04",entryId:"nullish",test:async()=>{assert.deepEqual(fn({a:null,b:undefined,c:0}),{c:0})}},
{id:"flattie-C05",entryId:"keep-nullish",test:async()=>{assert.deepEqual(fn({a:null,b:undefined},'.',true),{a:null,b:undefined})}},
{id:"flattie-C06",entryId:"holes",test:async()=>{assert.deepEqual(fn([,2],'.',true),{'0':undefined,'1':2});assert.deepEqual(fn([,2]),{'1':2})}},
{id:"flattie-C07",entryId:"leaves",test:async()=>{const f=()=>1;assert.deepEqual(fn({a:0,b:false,c:'',d:NaN,e:f}),{a:0,b:false,c:'',d:NaN,e:f})}},
{id:"flattie-C08",entryId:"empty",test:async()=>{assert.deepEqual(fn({a:[],b:{}}),{})}},
{id:"flattie-C09",entryId:"invalid-root",test:async()=>{for(const x of [null,undefined,1,false,'x'])assert.deepEqual(fn(x),{})}},
{id:"flattie-C10",entryId:"mutation",test:async()=>{const x={a:{b:1}};const y=fn(x);y['a.b']=9;assert.deepEqual(x,{a:{b:1}});assert.notEqual(fn(x),fn(x))}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"flattie-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"flattie-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
