import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function run(root){const mod=await import(pathToFileURL(resolve(root,'index.js')).href);const Main=mod.default;const results=[];
try{await (async()=>{const c=new Main({maxSize:5}),s=Symbol(),o={};c.set(NaN,o);c.set(s,undefined);assert.equal(c.get(NaN),o);assert.equal(c.has(s),true);assert.equal(c.get(s),undefined)})();results.push({...{"id": "E01", "goalId": "quick-lru-values", "entryId": "values"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E01", "goalId": "quick-lru-values", "entryId": "values"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{const calls=[];const c=new Main({maxSize:4,onEviction:(...x)=>calls.push(x)});c.set('x',1,{maxAge:2});await sleep(8);assert.equal(c.has('x'),false);assert.equal(c.get('x'),undefined);assert.deepEqual(calls,[['x',1]])})();results.push({...{"id": "E02", "goalId": "quick-lru-expiry", "entryId": "expiry"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E02", "goalId": "quick-lru-expiry", "entryId": "expiry"},status:'fail',detail:e.stack??String(e)});}
try{await (async()=>{let n=0;const c=new Main({maxSize:2,onEviction:()=>n++}),o={};c.set('x',o);c.resize(5);assert.equal(c.get('x'),o);assert.equal(c.maxSize,5);assert.equal(n,0)})();results.push({...{"id": "E03", "goalId": "quick-lru-resize", "entryId": "resize"},status:'pass',detail:'Independent observable assertions passed'});}catch(e){results.push({...{"id": "E03", "goalId": "quick-lru-resize", "entryId": "resize"},status:'fail',detail:e.stack??String(e)});}
return results;}
if(process.argv[1]===new URL(import.meta.url).pathname)console.log(JSON.stringify(await run(process.argv[2]),null,2));
