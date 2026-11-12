import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function run(root){const mod=await import(pathToFileURL(resolve(root,'index.js')).href);const Main=mod.default;const results=[];
try{await (async()=>{const x={};assert.equal(await Main(1)(()=>({then:r=>r(x)})),x)})();results.push({...{"id": "E01", "goalId": "p-limit-arguments", "entryId": "arguments"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E01", "goalId": "p-limit-arguments", "entryId": "arguments"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{const l=Main(1),e=new Error('async');const a=l(async()=>{throw e});const b=l(()=>4);await assert.rejects(a,x=>x===e);assert.equal(await b,4)})();results.push({...{"id": "E02", "goalId": "p-limit-failure", "entryId": "failure"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E02", "goalId": "p-limit-failure", "entryId": "failure"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{const l=Main(2);for(const x of [NaN,1.1,-Infinity,'3'])assert.throws(()=>l.concurrency=x,TypeError);assert.equal(l.concurrency,2)})();results.push({...{"id": "E03", "goalId": "p-limit-resize", "entryId": "resize"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E03", "goalId": "p-limit-resize", "entryId": "resize"},status:'fail',detail:e.stack??String(e)});}
return results;}
if(process.argv[1]===new URL(import.meta.url).pathname)console.log(JSON.stringify(await run(process.argv[2]),null,2));
