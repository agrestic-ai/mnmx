import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"templite-X01","goalId":"templite-render","entryId":"missing-null","scenario":"Missing intermediate and null nested values render empty","expected":"Missing intermediate and null nested values render empty"},{"id":"templite-X02","goalId":"templite-render","entryId":"no-html-escape","scenario":"Arrays and object values use ordinary string conversion","expected":"Arrays and object values use ordinary string conversion"},{"id":"templite-X03","goalId":"templite-render","entryId":"trimmed-path","scenario":"Tabs surrounding nested array path are trimmed","expected":"Tabs surrounding nested array path are trimmed"}];
const checks=[async(api,fn)=>{assert.equal(fn('A{{a.b.c}}B{{d.x}}C',{a:{b:null},d:{x:null}}),'ABC')},
async(api,fn)=>{assert.equal(fn('{{a}}|{{b}}',{a:[1,2],b:{}}),'1,2|[object Object]')},
async(api,fn)=>{assert.equal(fn('{{	 users.1.name 	}}',{users:[{}, {name:'雪'}]}),'雪')}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
