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
 await check("C01",async()=>{for(const c of [0,-1,1.2,NaN,"2"])assert.throws(()=>Main(c),TypeError);Main(Infinity);});
 await check("C02",async()=>{const l=Main(1);eq(await l((a,b)=>a+b,2,3),5);eq(await l(async()=>7),7);});
 await check("C03",async()=>{const l=Main(2);let active=0,peak=0;const r=await Promise.all(Array.from({length:7},(_,i)=>l(async()=>{peak=Math.max(peak,++active);await sleep(8);active--;return i;})));eq(peak,2);deep(r,[0,1,2,3,4,5,6]);});
 await check("C04",async()=>{const l=Main(1),e=new Error("x");const a=l(()=>{throw e;});const b=l(()=>9);await assert.rejects(a,x=>x===e);eq(await b,9);});
 await check("C05",async()=>{const l=Main(1);let release;const a=l(()=>new Promise(r=>release=r));await sleep(0);const b=l(()=>2);eq(l.activeCount,1);eq(l.pendingCount,1);release(1);await Promise.all([a,b]);await sleep(0);eq(l.activeCount,0);eq(l.pendingCount,0);});
 await check("C06",async()=>{const l=Main(1);let release;const a=l(()=>new Promise(r=>release=r));await sleep(0);const b=l(()=>2);l.concurrency=2;eq(await b,2);eq(l.concurrency,2);assert.throws(()=>l.concurrency=0,TypeError);release();await a;});
 await check("C07",async()=>{const l=Main(2);deep(await l.map(new Set([4,6]),async(v,i)=>{await sleep(6-i*4);return v+i;}),[4,7]);deep(await l.map([],x=>x),[]);});
 await check("C08",async()=>{const l=Main({concurrency:1,rejectOnClear:true});let release;const a=l(()=>new Promise(r=>release=r));await sleep(0);const b=l(()=>99);const check=assert.rejects(b,e=>e.name==="AbortError");l.clearQueue();await check;eq(l.pendingCount,0);release(4);eq(await a,4);});
 await check("C09",async()=>{let active=0,peak=0;const f=mod.limitFunction(async x=>{peak=Math.max(peak,++active);await sleep(5);active--;return x*2;},{concurrency:1});deep(await Promise.all([f(2),f(3)]),[4,6]);eq(peak,1);});
 await check("C10",async()=>{const l=Main(1);let release,called=false;const a=l(()=>new Promise(r=>release=r));await sleep(0);l(()=>{called=true;});l.clearQueue();eq(l.pendingCount,0);release();await a;await sleep(5);eq(called,false);});
 return results;
}
const cases=[{"id": "C01", "goalId": "p-limit-validate", "entryId": "validate"}, {"id": "C02", "goalId": "p-limit-arguments", "entryId": "arguments"}, {"id": "C03", "goalId": "p-limit-bound", "entryId": "bound"}, {"id": "C04", "goalId": "p-limit-failure", "entryId": "failure"}, {"id": "C05", "goalId": "p-limit-counts", "entryId": "counts"}, {"id": "C06", "goalId": "p-limit-resize", "entryId": "resize"}, {"id": "C07", "goalId": "p-limit-map", "entryId": "map"}, {"id": "C08", "goalId": "p-limit-clear", "entryId": "clear"}, {"id": "C09", "goalId": "p-limit-wrapper", "entryId": "wrapper"}, {"id": "C10", "goalId": "p-limit-clear", "entryId": "clear"}];
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){console.log(JSON.stringify(await run(process.argv[2]),null,2));}
