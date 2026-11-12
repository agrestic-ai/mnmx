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
 await check("C01",async()=>{for(const maxSize of [0,-1])assert.throws(()=>new Main({maxSize}),TypeError);});
 await check("C02",async()=>{const q=new Main({maxSize:5}),k={},v={};eq(q.set(k,v),q);eq(q.get(k),v);q.set("u",undefined);eq(q.has("u"),true);eq(q.has("missing"),false);});
 await check("C03",async()=>{let n=0;const q=new Main({maxSize:4,onEviction:()=>n++});q.set("a",1);eq(q.delete("a"),true);eq(q.delete("a"),false);q.set("b",2);q.clear();eq(q.size,0);eq(n,0);});
 await check("C04",async()=>{const q=new Main({maxSize:4});q.set("a",1);q.set("a",2);eq(q.size,1);deep([...q.keys()],["a"]);eq(q.peek("a"),2);});
 await check("C05",async()=>{const ev=[];const q=new Main({maxSize:2,onEviction:(k,v)=>ev.push([k,v])});for(let i=0;i<8;i++)q.set(i,i*2);eq(q.has(0),false);eq(q.has(7),true);assert(q.size<=2);assert(ev.some(([k,v])=>k===0&&v===0));});
 await check("C06",async()=>{const ev=[];const q=new Main({maxSize:4,maxAge:Infinity,onEviction:(k,v)=>ev.push([k,v])});q.set("a",1,{maxAge:4});q.set("b",2);await sleep(15);eq(q.get("a"),undefined);eq(q.has("a"),false);eq(q.get("b"),2);deep(ev,[["a",1]]);});
 await check("C07",async()=>{const q=new Main({maxSize:4});eq(q.expiresIn("x"),undefined);q.set("a",1);eq(q.expiresIn("a"),Infinity);q.set("b",2,{maxAge:4});await sleep(12);assert(q.expiresIn("b")<=0);assert(q.expiresIn("b")<=0);});
 await check("C08",async()=>{const q=new Main({maxSize:5});q.set("a",1);q.set("b",2);deep([...q.entries()],[["a",1],["b",2]]);deep([...q.entriesDescending()],[["b",2],["a",1]]);deep([...q.values()],[1,2]);const seen=[];q.forEach((v,k,c)=>{eq(c,q);seen.push([k,v]);});deep(seen,[["a",1],["b",2]]);});
 await check("C09",async()=>{const q=new Main({maxSize:5});q.set("a",1);q.set("b",2);q.set("c",3);q.resize(2);eq(q.maxSize,2);eq(q.has("a"),false);eq(q.get("c"),3);assert.throws(()=>q.resize(0),TypeError);});
 await check("C10",async()=>{const ev=[];const q=new Main({maxSize:5,onEviction:k=>ev.push(k)});q.set("a",1);q.set("b",2);q.set("c",3);q.evict(99);deep([...q.keys()],["c"]);deep(ev,["a","b"]);});
 await check("C11",async()=>{const q=new Main({maxSize:5,maxAge:100});assert(q instanceof Map);eq(q.maxSize,5);eq(q.maxAge,100);});
 return results;
}
const cases=[{"id": "C01", "goalId": "quick-lru-validate", "entryId": "validate"}, {"id": "C02", "goalId": "quick-lru-values", "entryId": "values"}, {"id": "C03", "goalId": "quick-lru-delete", "entryId": "delete"}, {"id": "C04", "goalId": "quick-lru-update", "entryId": "update"}, {"id": "C05", "goalId": "quick-lru-pressure", "entryId": "pressure"}, {"id": "C06", "goalId": "quick-lru-expiry", "entryId": "expiry"}, {"id": "C07", "goalId": "quick-lru-ttl", "entryId": "ttl"}, {"id": "C08", "goalId": "quick-lru-iteration", "entryId": "iteration"}, {"id": "C09", "goalId": "quick-lru-resize", "entryId": "resize"}, {"id": "C10", "goalId": "quick-lru-evict", "entryId": "evict"}, {"id": "C11", "goalId": "quick-lru-values", "entryId": "values"}];
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){console.log(JSON.stringify(await run(process.argv[2]),null,2));}
