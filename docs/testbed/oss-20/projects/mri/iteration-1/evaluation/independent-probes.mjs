import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"mri-X01","goalId":"mri-options","entryId":"aliases","scenario":"Multiple aliases mirror repeated numeric values","expected":"Multiple aliases mirror repeated numeric values"},{"id":"mri-X02","goalId":"mri-parse","entryId":"terminator","scenario":"Terminator at start preserves negative and flag text","expected":"Terminator at start preserves negative and flag text"},{"id":"mri-X03","goalId":"mri-options","entryId":"defaults","scenario":"Explicit false overrides true default","expected":"Explicit false overrides true default"}];
const checks=[async(api,fn)=>{assert.deepEqual(fn(['-x','2','--size','3'],{alias:{size:['x','s']}}),{_:[],x:[2,3],s:[2,3],size:[2,3]})},
async(api,fn)=>{assert.deepEqual(fn(['--','-3','--no-x']),{_:['-3','--no-x']})},
async(api,fn)=>{assert.deepEqual(fn(['--no-cache'],{default:{cache:true}}),{_:[],cache:false})}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
