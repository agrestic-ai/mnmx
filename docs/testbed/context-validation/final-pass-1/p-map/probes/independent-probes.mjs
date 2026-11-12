import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function run(root){const mod=await import(pathToFileURL(resolve(root,'index.js')).href);const Main=mod.default;const results=[];
try{await (async()=>{assert.deepEqual(await Main([1,2,3],()=>mod.pMapSkip),[])})();results.push({...{"id": "E01", "goalId": "p-map-skip", "entryId": "skip"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E01", "goalId": "p-map-skip", "entryId": "skip"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{const e=new Error('input');await assert.rejects(Main([Promise.reject(e)],x=>x),x=>x===e)})();results.push({...{"id": "E02", "goalId": "p-map-promises", "entryId": "promises"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E02", "goalId": "p-map-promises", "entryId": "promises"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{await assert.rejects(Main([1],()=>Promise.reject(undefined),{stopOnError:false}),e=>e instanceof AggregateError&&e.errors.length===1&&e.errors[0]===undefined)})();results.push({...{"id": "E03", "goalId": "p-map-aggregate", "entryId": "aggregate"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E03", "goalId": "p-map-aggregate", "entryId": "aggregate"},status:'fail',detail:e.stack??String(e)});}
return results;}
if(process.argv[1]===new URL(import.meta.url).pathname)console.log(JSON.stringify(await run(process.argv[2]),null,2));
