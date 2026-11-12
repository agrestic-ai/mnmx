import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function run(root){const mod=await import(pathToFileURL(resolve(root,'index.js')).href);const Main=mod.default;const results=[];
try{await (async()=>{const e=new Error('hook');let n=0;await assert.rejects(Main(()=>{n++;throw new Error('input')},{retries:2,minTimeout:0,onFailedAttempt:async()=>{throw e}}),x=>x===e);assert.equal(n,1)})();results.push({...{"id": "E01", "goalId": "p-retry-hook", "entryId": "hook"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E01", "goalId": "p-retry-hook", "entryId": "hook"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{let n=0;const e=new Error('x');await assert.rejects(Main(()=>{n++;throw e},{retries:2,minTimeout:0,shouldRetry:async()=>false}),x=>x===e);assert.equal(n,1)})();results.push({...{"id": "E02", "goalId": "p-retry-policy", "entryId": "policy"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E02", "goalId": "p-retry-policy", "entryId": "policy"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{for(const retries of [true,NaN,-Infinity]){let n=0;await assert.rejects(Main(()=>n++,{retries}),TypeError);assert.equal(n,0)}})();results.push({...{"id": "E03", "goalId": "p-retry-validate", "entryId": "validate"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E03", "goalId": "p-retry-validate", "entryId": "validate"},status:'fail',detail:e.stack??String(e)});}
try{assert.equal(await Main(()=>7,{retries:Infinity}),7);results.push({id:'E04',goalId:'p-retry-retry',entryId:'retry',status:'pass',detail:'Infinity permits first success'});}catch(e){results.push({id:'E04',goalId:'p-retry-retry',entryId:'retry',status:'fail',detail:e.stack??String(e)});}
return results;}
if(process.argv[1]===new URL(import.meta.url).pathname)console.log(JSON.stringify(await run(process.argv[2]),null,2));
