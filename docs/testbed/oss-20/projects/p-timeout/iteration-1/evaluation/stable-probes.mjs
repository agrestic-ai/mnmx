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
 await check("C01",async()=>{eq(await Main(Promise.resolve(4),{milliseconds:100}),4);});
 await check("C02",async()=>{const e=new Error("x");await assert.rejects(Main(Promise.reject(e),{milliseconds:100}),x=>x===e);});
 await check("C03",async()=>{await assert.rejects(Main(new Promise(()=>{}),{milliseconds:5}),e=>e instanceof mod.TimeoutError&&e.name==="TimeoutError");});
 await check("C04",async()=>{await assert.rejects(Main(new Promise(()=>{}),{milliseconds:3,message:"custom"}),e=>e.message==="custom");const e=new Error("own");await assert.rejects(Main(new Promise(()=>{}),{milliseconds:3,message:e}),x=>x===e);});
 await check("C05",async()=>{eq(await Main(new Promise(()=>{}),{milliseconds:3,message:false}),undefined);});
 await check("C06",async()=>{eq(await Main(new Promise(()=>{}),{milliseconds:3,fallback:async()=>9}),9);const e=new Error("fallback");await assert.rejects(Main(new Promise(()=>{}),{milliseconds:3,fallback:()=>{throw e;}}),x=>x===e);});
 await check("C07",async()=>{for(const milliseconds of [0,-1,NaN,"5"])await assert.rejects(Main(Promise.resolve(1),{milliseconds}),TypeError);});
 await check("C08",async()=>{let resolve;const p=Main(new Promise(r=>resolve=r),{milliseconds:3});p.clear();await sleep(10);resolve(7);eq(await p,7);});
 await check("C09",async()=>{const c=new AbortController(),e=new Error("stop");const p=Main(new Promise(()=>{}),{milliseconds:100,signal:c.signal});c.abort(e);await assert.rejects(p,x=>x===e);await assert.rejects(Main(Promise.resolve(1),{milliseconds:100,signal:c.signal}),x=>x===e);});
 await check("C10",async()=>{let n=0;const p=new Promise(()=>{});p.cancel=()=>n++;await assert.rejects(Main(p,{milliseconds:3}));eq(n,1);});
 await check("C11",async()=>{eq(await Main(Promise.resolve(3),{milliseconds:Infinity}),3);});
 await check("C12",async()=>{let clears=0;eq(await Main(Promise.resolve(2),{milliseconds:100,customTimers:{setTimeout:(fn,ms)=>setTimeout(fn,ms),clearTimeout:id=>{clears++;clearTimeout(id);}}}),2);eq(clears,1);});
 return results;
}
const cases=[{"id": "C01", "goalId": "p-timeout-resolve", "entryId": "resolve"}, {"id": "C02", "goalId": "p-timeout-reject", "entryId": "reject"}, {"id": "C03", "goalId": "p-timeout-timeout", "entryId": "timeout"}, {"id": "C04", "goalId": "p-timeout-message", "entryId": "message"}, {"id": "C05", "goalId": "p-timeout-silent", "entryId": "silent"}, {"id": "C06", "goalId": "p-timeout-fallback", "entryId": "fallback"}, {"id": "C07", "goalId": "p-timeout-validate", "entryId": "validate"}, {"id": "C08", "goalId": "p-timeout-clear", "entryId": "clear"}, {"id": "C09", "goalId": "p-timeout-abort", "entryId": "abort"}, {"id": "C10", "goalId": "p-timeout-cancel", "entryId": "cancel"}, {"id": "C11", "goalId": "p-timeout-infinity", "entryId": "infinity"}, {"id": "C12", "goalId": "p-timeout-clear", "entryId": "clear"}];
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){console.log(JSON.stringify(await run(process.argv[2]),null,2));}
