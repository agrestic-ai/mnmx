import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"qss-X01","goalId":"qss-encode","entryId":"array-values","scenario":"Array booleans, null and Unicode preserve order","expected":"Array booleans, null and Unicode preserve order"},{"id":"qss-X02","goalId":"qss-decode","entryId":"repeated-keys","scenario":"Repeated bare and numeric values remain ordered","expected":"Repeated bare and numeric values remain ordered"},{"id":"qss-X03","goalId":"qss-decode","entryId":"bad-escape","scenario":"Truncated multibyte percent escape throws","expected":"Truncated multibyte percent escape throws"}];
const checks=[async(api,fn)=>{assert.equal(api.encode({a:[false,null,'雪']}),'a=false&a=null&a=%E9%9B%AA')},
async(api,fn)=>{assert.deepEqual(api.decode('a&a=0&a=false&a=word'),{a:['',0,false,'word']})},
async(api,fn)=>{assert.throws(()=>api.decode('x=%E9%9B'),URIError)}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
