import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"regexparam-X01","goalId":"regexparam-parse","entryId":"named-parameters","scenario":"Three named keys reject an empty required segment","expected":"Three named keys reject an empty required segment"},{"id":"regexparam-X02","goalId":"regexparam-parse","entryId":"loose-boundary","scenario":"Loose route rejects longer same-segment prefix","expected":"Loose route rejects longer same-segment prefix"},{"id":"regexparam-X03","goalId":"regexparam-inject","entryId":"inject-missing","scenario":"Missing optional route segment leaves following literal intact","expected":"Missing optional route segment leaves following literal intact"}];
const checks=[async(api,fn)=>{let r=api.parse('/a/:one/:two/:three');assert.deepEqual(r.keys,['one','two','three']);assert.equal(r.pattern.test('/a/x//z'),false);assert.deepEqual(r.pattern.exec('/a/x/y/z').slice(1),['x','y','z'])},
async(api,fn)=>{let r=api.parse('/news/:id',true);assert.equal(r.pattern.test('/newsroom/3'),false);assert.equal(r.pattern.test('/news/3/comments'),true)},
async(api,fn)=>{assert.equal(api.inject('/a/:id?/edit',{}),'/a/edit')}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
