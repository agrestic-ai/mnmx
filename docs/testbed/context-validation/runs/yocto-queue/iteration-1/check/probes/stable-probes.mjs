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
 await check("C01",async()=>{const q=new Main(); eq(q.size,0); eq(q.dequeue(),undefined); eq(q.peek(),undefined);});
 await check("C02",async()=>{const q=new Main(); q.enqueue(1);q.enqueue(2);eq(q.size,2);eq(q.dequeue(),1);eq(q.dequeue(),2);eq(q.size,0);});
 await check("C03",async()=>{const q=new Main();q.enqueue(3);eq(q.peek(),3);eq(q.peek(),3);eq(q.size,1);});
 await check("C04",async()=>{const q=new Main(),o={};for(const x of [undefined,null,false,o])q.enqueue(x);eq(q.dequeue(),undefined);eq(q.size,3);eq(q.dequeue(),null);eq(q.dequeue(),false);eq(q.dequeue(),o);});
 await check("C05",async()=>{const q=new Main();q.enqueue(1);q.enqueue(2);deep([...q],[1,2]);eq(q.size,2);deep([...q],[1,2]);});
 await check("C06",async()=>{const q=new Main();q.enqueue(1);q.clear();eq(q.size,0);q.enqueue(4);eq(q.dequeue(),4);});
 await check("C07",async()=>{const q=new Main();q.enqueue(1);q.enqueue(2);deep([...q.drain()],[1,2]);eq(q.size,0);});
 await check("C08",async()=>{const q=new Main();q.enqueue(1);q.enqueue(2);const it=q.drain();eq(it.next().value,1);eq(q.size,1);it.return();eq(q.dequeue(),2);});
 await check("C09",async()=>{const q=new Main();for(let i=0;i<20;i++){q.enqueue(i);eq(q.dequeue(),i);eq(q.size,0);}});
 await check("C10",async()=>{const q=new Main();for(const x of [1,2,3])q.enqueue(x);for(const x of q.drain()){eq(x,1);break;}deep([...q],[2,3]);eq(q.size,2);});
 return results;
}
const cases=[{"id": "C01", "goalId": "yocto-queue-empty", "entryId": "empty"}, {"id": "C02", "goalId": "yocto-queue-fifo", "entryId": "fifo"}, {"id": "C03", "goalId": "yocto-queue-peek", "entryId": "peek"}, {"id": "C04", "goalId": "yocto-queue-values", "entryId": "values"}, {"id": "C05", "goalId": "yocto-queue-iterate", "entryId": "iterate"}, {"id": "C06", "goalId": "yocto-queue-clear", "entryId": "clear"}, {"id": "C07", "goalId": "yocto-queue-drain", "entryId": "drain"}, {"id": "C08", "goalId": "yocto-queue-partial-drain", "entryId": "partial-drain"}, {"id": "C09", "goalId": "yocto-queue-refill", "entryId": "refill"}, {"id": "C10", "goalId": "yocto-queue-partial-drain", "entryId": "partial-drain"}];
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){console.log(JSON.stringify(await run(process.argv[2]),null,2));}
