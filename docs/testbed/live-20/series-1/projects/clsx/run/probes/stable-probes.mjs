#!/usr/bin/env node
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
export async function run(candidateRoot, options={}) {
 let mod;try {mod=options.original ? await (await import('./original-adapter.mjs')).load(candidateRoot) : await import(pathToFileURL(join(resolve(candidateRoot),'index.js')).href);} catch(error) {return [{"id": "clsx-C01", "goalId": "clsx-core", "entryId": "strings", "status": "unsupported"}, {"id": "clsx-C02", "goalId": "clsx-core", "entryId": "falsy", "status": "unsupported"}, {"id": "clsx-C03", "goalId": "clsx-core", "entryId": "numbers", "status": "unsupported"}, {"id": "clsx-C04", "goalId": "clsx-core", "entryId": "nested", "status": "unsupported"}, {"id": "clsx-C05", "goalId": "clsx-core", "entryId": "objects", "status": "unsupported"}, {"id": "clsx-C06", "goalId": "clsx-core", "entryId": "empty", "status": "unsupported"}, {"id": "clsx-C07", "goalId": "clsx-core", "entryId": "duplicates", "status": "unsupported"}, {"id": "clsx-C08", "goalId": "clsx-core", "entryId": "whitespace", "status": "unsupported"}, {"id": "clsx-C09", "goalId": "clsx-core", "entryId": "mutation", "status": "unsupported"}, {"id": "clsx-C10", "goalId": "clsx-core", "entryId": "exports", "status": "unsupported"}].map(x=>({...x,detail:'Entry load failed: '+error.message}));}
 const fn=mod.default;
 const cases=[{id:"clsx-C01",entryId:"strings",test:async()=>{assert.equal(fn('alpha','beta'),'alpha beta')}},
{id:"clsx-C02",entryId:"falsy",test:async()=>{assert.equal(fn(false,true,0,NaN,null,undefined,''),'')}},
{id:"clsx-C03",entryId:"numbers",test:async()=>{assert.equal(fn(0,2,-3),'2 -3')}},
{id:"clsx-C04",entryId:"nested",test:async()=>{assert.equal(fn(['a',[false,{b:1,c:0},['c']]]),'a b c')}},
{id:"clsx-C05",entryId:"objects",test:async()=>{assert.equal(fn({a:[],b:0,c:{}}),'a c')}},
{id:"clsx-C06",entryId:"empty",test:async()=>{assert.equal(fn(), ''); assert.equal(fn([],{}),'')}},
{id:"clsx-C07",entryId:"duplicates",test:async()=>{assert.equal(fn('a',['a']),'a a')}},
{id:"clsx-C08",entryId:"whitespace",test:async()=>{assert.equal(fn(' a ','b '),' a  b ')}},
{id:"clsx-C09",entryId:"mutation",test:async()=>{const a=['a',{b:1}]; fn(a); assert.deepEqual(a,['a',{b:1}])}},
{id:"clsx-C10",entryId:"exports",test:async()=>{assert.equal(mod.default,mod.clsx)}}];
 const results=[];for(const c of cases) {try {await c.test();results.push({id:c.id,goalId:"clsx-core",entryId:c.entryId,status:'pass',detail:'Executed independent assertion(s).'});}catch(error){results.push({id:c.id,goalId:"clsx-core",entryId:c.entryId,status:'fail',detail:error.stack});}} return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) console.log(JSON.stringify(await run(process.argv[2],{original:process.argv.includes('--original')}),null,2));
