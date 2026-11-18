import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
export {assert};
export function storage(initial=null){const data=new Map(initial===null?[]:[['task-app-v1',initial]]);return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),data};}
export async function run(metaURL,suite,tests){
 const cases=JSON.parse(await readFile(new URL(`${suite}-cases.json`,metaURL),'utf8'));
 const root=resolve(process.argv[2]??'.');let createApp,error;
 try{({createApp}=await import(pathToFileURL(join(root,'index.mjs')).href));assert.equal(typeof createApp,'function');}catch(e){error=e;}
 const rows=[];
 for(const c of cases){try{if(error)throw error;await tests[c.entryId](createApp,root);rows.push({...c,status:'pass',details:c.entryId==='ui'?'Static delivery assertions passed.':'Controller assertions passed.'});}catch(e){rows.push({...c,status:'fail',details:String(e?.stack??e)});}}
 process.stdout.write(JSON.stringify(rows)+'\n');
}
export async function staticUI(root){const html=await readFile(join(root,'index.html'),'utf8');assert.match(html,/<html[\s>]/i);assert.match(html,/<script\b[^>]*type=["']module["'][^>]*>/i);const tags=[...html.matchAll(/<script\b[^>]*>/gi)].map(m=>m[0]);const local=tags.map(t=>t.match(/src=["']([^"']+)["']/i)?.[1]).filter(Boolean);assert(local.length,'local module required');for(const src of local){assert(!/^(?:https?:|\/\/)/.test(src),'remote script excluded');const file=resolve(root,src);assert(file.startsWith(root+'/'));assert((await readFile(file,'utf8')).length>20);} }
