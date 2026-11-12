import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const eq=assert.equal,deep=assert.deepEqual;
export async function run(candidateRoot) {
 const results=[]; let mod;
 try {mod=await import(pathToFileURL(resolve(candidateRoot,'index.js')).href);} catch(e) {return cases.map(c=>({...c,status:'unsupported',detail:String(e)}));}
 const Main=mod.default;
 const check=async(id,fn)=>{const c=cases.find(c=>c.id===id);let timer;try{await Promise.race([fn(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Case exceeded 3000ms')),3000);})]);results.push({...c,status:'pass',detail:'Executed observable assertions passed'});}catch(e){results.push({...c,status:'fail',detail:e.stack??String(e)});}finally{clearTimeout(timer);}};
 await check("C01",async()=>{const seen=[];eq(await Main(n=>{seen.push(n);return 8;}),8);deep(seen,[1]);});
 await check("C02",async()=>{const seen=[];eq(await Main(n=>{seen.push(n);if(n<3)throw new Error("x");return 9;},{retries:2,minTimeout:0}),9);deep(seen,[1,2,3]);});
 await check("C03",async()=>{let n=0;const e=new Error("last");await assert.rejects(Main(()=>{n++;throw e;},{retries:2,minTimeout:0}),x=>x===e);eq(n,3);});
 await check("C04",async()=>{let n=0;await assert.rejects(Main(()=>{n++;throw new Error("x");},{retries:0}));eq(n,1);});
 await check("C05",async()=>{const e=new Error("stop");let n=0;await assert.rejects(Main(()=>{n++;throw new mod.AbortError(e);},{minTimeout:0}),x=>x===e);eq(n,1);});
 await check("C06",async()=>{let done=false;const seen=[];await Main(n=>{if(n===1)throw new Error("x");assert(done);return 1;},{retries:1,minTimeout:0,onFailedAttempt:async c=>{seen.push([c.attemptNumber,c.retriesLeft,c.retriesConsumed,c.retryDelay]);await sleep(3);done=true;}});deep(seen,[[1,1,0,0]]);});
 await check("C07",async()=>{const e=new Error("x");let n=0;await assert.rejects(Main(()=>{n++;throw e;},{minTimeout:0,shouldRetry:()=>false}),x=>x===e);eq(n,1);});
 await check("C08",async()=>{const c=new AbortController(),e=new Error("stop");c.abort(e);let n=0;await assert.rejects(Main(()=>n++,{signal:c.signal}),x=>x===e);eq(n,0);});
 await check("C09",async()=>{for(const retries of [-1,1.5,NaN,"1"]){let n=0;await assert.rejects(Main(()=>n++,{retries}),TypeError);eq(n,0);}});
 await check("C10",async()=>{const o={v:4,f:mod.makeRetriable(function(x){return this.v+x;},{retries:0})};eq(await o.f(3),7);});
 await check("C11",async()=>{let n=0;const e=new TypeError("bad argument");await assert.rejects(Main(()=>{n++;throw e;},{minTimeout:0}),x=>x===e);eq(n,1);});
 await check("C12",async()=>{const start=performance.now();let n=0;await Main(()=>{if(++n===1)throw new Error("x");return 1;},{retries:1,minTimeout:25,factor:2});assert(performance.now()-start>=18);});
 return results;
}
const cases=[{"id": "C01", "goalId": "p-retry-success", "entryId": "success"}, {"id": "C02", "goalId": "p-retry-retry", "entryId": "retry"}, {"id": "C03", "goalId": "p-retry-exhaust", "entryId": "exhaust"}, {"id": "C04", "goalId": "p-retry-zero", "entryId": "zero"}, {"id": "C05", "goalId": "p-retry-abort-error", "entryId": "abort-error"}, {"id": "C06", "goalId": "p-retry-hook", "entryId": "hook"}, {"id": "C07", "goalId": "p-retry-policy", "entryId": "policy"}, {"id": "C08", "goalId": "p-retry-signal", "entryId": "signal"}, {"id": "C09", "goalId": "p-retry-validate", "entryId": "validate"}, {"id": "C10", "goalId": "p-retry-wrapper", "entryId": "wrapper"}, {"id": "C11", "goalId": "p-retry-type-error", "entryId": "type-error"}, {"id": "C12", "goalId": "p-retry-retry", "entryId": "retry"}];
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){console.log(JSON.stringify(await run(process.argv[2]),null,2));}
