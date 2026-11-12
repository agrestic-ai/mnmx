import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const cases=[{"id":"obj-str-X01","goalId":"obj-str-classes","entryId":"inherited-enumerable","scenario":"Own falsey key shadows inherited truthy key","expected":"Own falsey key shadows inherited truthy key"},{"id":"obj-str-X02","goalId":"obj-str-classes","entryId":"unchanged-input","scenario":"Frozen null-prototype object is serialized without mutation","expected":"Frozen null-prototype object is serialized without mutation"},{"id":"obj-str-X03","goalId":"obj-str-classes","entryId":"enumeration-order","scenario":"Inherited integers follow own string keys","expected":"Inherited integers follow own string keys"}];
const checks=[async(api,fn)=>{let x=Object.create({a:true,b:true});x.a=false;x.c=true;assert.equal(fn(x),'c b')},
async(api,fn)=>{let x=Object.freeze(Object.assign(Object.create(null),{a:1,b:0}));assert.equal(fn(x),'a')},
async(api,fn)=>{let x=Object.create({'2':true,z:true});x.a=true;x['1']=true;assert.equal(fn(x),'1 a 2 z')}];
export async function run(api){let out=[];for(let i=0;i<cases.length;i++){let {id,goalId,entryId,scenario}=cases[i];try{await checks[i](api,api.default);out.push({id,goalId,entryId,status:'pass',detail:scenario})}catch(e){out.push({id,goalId,entryId,status:'fail',detail:e.stack})}}return out}
if(process.argv[2] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await run(await import(pathToFileURL(process.argv[2]))),null,2));
