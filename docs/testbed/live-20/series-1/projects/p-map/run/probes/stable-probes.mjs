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
 await check("C01",async()=>{deep(await Main([3,1,2],async(v,i)=>{await sleep(v*3);return [v,i];}),[[3,0],[1,1],[2,2]]);});
 await check("C02",async()=>{deep(await Main([],x=>x),[]);});
 await check("C03",async()=>{deep(await Main([Promise.resolve(2),3],x=>x*2),[4,6]);});
 await check("C04",async()=>{let a=0,p=0;await Main([1,2,3,4,5],async()=>{p=Math.max(p,++a);await sleep(5);a--;},{concurrency:2});eq(p,2);});
 await check("C05",async()=>{async function* g(){yield 2;yield Promise.resolve(4);}deep(await Main(g(),x=>x+1),[3,5]);});
 await check("C06",async()=>{deep(await Main([1,2,3],x=>x===2?mod.pMapSkip:x*2),[2,6]);});
 await check("C07",async()=>{const e=new Error("x");await assert.rejects(Main([1],()=>{throw e;}),x=>x===e);});
 await check("C08",async()=>{const es=[new Error("a"),new Error("b")];let n=0;await assert.rejects(Main([0,1,2],x=>{n++;if(x<2)throw es[x];return x;},{stopOnError:false}),e=>e instanceof AggregateError&&e.errors[0]===es[0]&&e.errors[1]===es[1]);eq(n,3);});
 await check("C09",async()=>{await assert.rejects(Main([1],x=>x,{concurrency:0}),TypeError);await assert.rejects(Main([1],null),TypeError);});
 await check("C10",async()=>{const c=new AbortController(),e=new Error("stop");c.abort(e);let n=0;await assert.rejects(Main([1],()=>n++,{signal:c.signal}),x=>x===e);eq(n,0);});
 await check("C11",async()=>{const c=new AbortController(),e=new Error("stop");const p=Main([1,2],async()=>{await sleep(20);return 1;},{concurrency:1,signal:c.signal});setTimeout(()=>c.abort(e),3);await assert.rejects(p,x=>x===e);});
 return results;
}
const cases=[{"id": "C01", "goalId": "p-map-order", "entryId": "order"}, {"id": "C02", "goalId": "p-map-empty", "entryId": "empty"}, {"id": "C03", "goalId": "p-map-promises", "entryId": "promises"}, {"id": "C04", "goalId": "p-map-bound", "entryId": "bound"}, {"id": "C05", "goalId": "p-map-async-source", "entryId": "async-source"}, {"id": "C06", "goalId": "p-map-skip", "entryId": "skip"}, {"id": "C07", "goalId": "p-map-reject", "entryId": "reject"}, {"id": "C08", "goalId": "p-map-aggregate", "entryId": "aggregate"}, {"id": "C09", "goalId": "p-map-validate", "entryId": "validate"}, {"id": "C10", "goalId": "p-map-abort", "entryId": "abort"}, {"id": "C11", "goalId": "p-map-abort", "entryId": "abort"}];
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){console.log(JSON.stringify(await run(process.argv[2]),null,2));}
