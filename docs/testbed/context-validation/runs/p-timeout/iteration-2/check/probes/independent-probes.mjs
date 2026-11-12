import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function run(root){const mod=await import(pathToFileURL(resolve(root,'index.js')).href);const Main=mod.default;const results=[];
try{await (async()=>{const e=new Error('fallback');await assert.rejects(Main(new Promise(()=>{}),{milliseconds:5,fallback:()=>Promise.reject(e)}),x=>x===e)})();results.push({...{"id": "E01", "goalId": "p-timeout-fallback", "entryId": "fallback"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E01", "goalId": "p-timeout-fallback", "entryId": "fallback"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{let reject;const e=new Error('late');const p=Main(new Promise((_,r)=>reject=r),{milliseconds:5});p.clear();p.clear();await sleep(10);reject(e);await assert.rejects(p,x=>x===e)})();results.push({...{"id": "E02", "goalId": "p-timeout-clear", "entryId": "clear"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E02", "goalId": "p-timeout-clear", "entryId": "clear"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{const e=new Error('infinity');await assert.rejects(Main(Promise.reject(e),{milliseconds:Infinity}),x=>x===e)})();results.push({...{"id": "E03", "goalId": "p-timeout-infinity", "entryId": "infinity"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E03", "goalId": "p-timeout-infinity", "entryId": "infinity"},status:'fail',detail:e.stack??String(e)});}
return results;}
if(process.argv[1]===new URL(import.meta.url).pathname)console.log(JSON.stringify(await run(process.argv[2]),null,2));
