import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"rosetta-X01","goalId":"rosetta-state","entryId":"merge-table","scenario":"Shallow replacement removes prior nested member","expected":"Shallow replacement removes prior nested member"},{"id":"rosetta-X02","goalId":"rosetta-translate","entryId":"raw-values","scenario":"Array and object values retain identity","expected":"Array and object values retain identity"},{"id":"rosetta-X03","goalId":"rosetta-translate","entryId":"callback","scenario":"Callback may return false without conversion","expected":"Callback may return false without conversion"}];
const checks=[async(api,fn)=>{let r=fn({en:{a:{x:'old',y:'keep'},b:'B'}});r.locale('en');r.set('en',{a:{x:'new'}});assert.equal(r.t('a.y'),'');assert.equal(r.t('a.x'),'new');assert.equal(r.t('b'),'B')},
async(api,fn)=>{let arr=[1],obj={a:2},r=fn({en:{arr,obj}});r.locale('en');assert.equal(r.t('arr'),arr);assert.equal(r.t('obj'),obj)},
async(api,fn)=>{let params={},r=fn({en:{x:p=>{assert.equal(p,params);return false}}});r.locale('en');assert.equal(r.t('x',params),false)}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
