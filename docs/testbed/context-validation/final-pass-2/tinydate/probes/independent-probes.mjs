import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"tinydate-X01","goalId":"tinydate-format","entryId":"time-tokens","scenario":"Midnight and millisecond zero pad correctly","expected":"Midnight and millisecond zero pad correctly"},{"id":"tinydate-X02","goalId":"tinydate-custom","entryId":"custom-token","scenario":"Custom token gets supplied Date by identity","expected":"Custom token gets supplied Date by identity"},{"id":"tinydate-X03","goalId":"tinydate-format","entryId":"reuse-renderer","scenario":"Renderer tracks mutation of a reused date","expected":"Renderer tracks mutation of a reused date"}];
const checks=[async(api,fn)=>{assert.equal(fn('{HH}:{mm}:{ss}.{fff}')(new Date(2024,0,1,0,0,0,0)),'00:00:00.000')},
async(api,fn)=>{let d=new Date(2024,1,29);assert.equal(fn('{DAY}',{DAY:x=>{assert.equal(x,d);return 'leap'}})(d),'leap')},
async(api,fn)=>{let d=new Date(2024,0,1);let r=fn('{DD}');assert.equal(r(d),'01');d.setDate(9);assert.equal(r(d),'09')}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
