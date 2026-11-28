import http from 'node:http';
import {readFile, writeFile, rename, unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?`[${x.map(canon).join(',')}]`:`{${Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')}}`):JSON.stringify(x);
export async function createServer({file}) {
 let state={items:{},keys:{}};
 try {state=JSON.parse(await readFile(file,'utf8')); if(!state||typeof state.items!=='object'||!state.items||typeof state.keys!=='object'||!state.keys||Array.isArray(state.items)||Array.isArray(state.keys)) throw Error('Invalid storage');} catch(e){if(e.code!=='ENOENT') throw e;}
 let chain=Promise.resolve();
 const persist=async next=>{let temp=file+'.'+randomUUID()+'.tmp';try{await writeFile(temp,JSON.stringify(next));await rename(temp,file)}catch(e){await unlink(temp).catch(()=>{});throw e}state=next};
 const respond=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))};
 const err=(res,status,msg)=>respond(res,status,{error:msg});
 const body=async req=>{let chunks=[];for await(const c of req)chunks.push(c);try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Error('Invalid JSON')}};
 const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const run=async(req,res)=>{let path=new URL(req.url,'http://localhost').pathname, m=path.match(/^\/items\/([^/]+)$/), id=m?.[1]; if(id){try{id=decodeURIComponent(id)}catch{return err(res,404,'Not found')}}
 if(req.method==='GET'&&path==='/items')return respond(res,200,Object.keys(state.items).sort().map(k=>state.items[k]));
 if(req.method==='GET'&&m)return Object.hasOwn(state.items,id)?respond(res,200,state.items[id]):err(res,404,'Not found');
 if(req.method==='POST'&&path==='/items'){let b;try{b=await body(req)}catch{return err(res,400,'Invalid JSON')}if(!shape(b,['id','value'])||typeof b.id!=='string'||!/^[A-Za-z0-9_-]+$/.test(b.id))return err(res,400,'Invalid body');let key=req.headers['idempotency-key'], fingerprint=canon(b);if(key!==undefined&&Object.hasOwn(state.keys,key)){let x=state.keys[key];return x.fingerprint===fingerprint?respond(res,201,x.resource):err(res,409,'Idempotency conflict')}if(Object.hasOwn(state.items,b.id))return err(res,409,'Duplicate id');let item={id:b.id,value:b.value,version:1},next=structuredClone(state);Object.defineProperty(next.items,b.id,{value:item,enumerable:true,writable:true,configurable:true});if(key!==undefined)Object.defineProperty(next.keys,key,{value:{fingerprint,resource:item},enumerable:true,writable:true,configurable:true});await persist(next);return respond(res,201,item)}
 if((req.method==='PUT'||req.method==='DELETE')&&m){if(!Object.hasOwn(state.items,id))return err(res,404,'Not found');let h=req.headers['if-match'];if(h===undefined)return err(res,428,'If-Match is required. GET this item and review it. To proceed, send its version in the If-Match header.');if(!/^\d+$/.test(h))return err(res,400,'Invalid If-Match');if(Number(h)!==state.items[id].version)return err(res,412,"The If-Match value differs from the current version. GET this item and review its current state. If you still want to proceed, retry with its current version in If-Match.");let old=state.items[id],next=structuredClone(state),result=old;if(req.method==='PUT'){let b;try{b=await body(req)}catch{return err(res,400,'Invalid JSON')}if(!shape(b,['value']))return err(res,400,'Invalid body');result={id,value:b.value,version:old.version+1};next.items[id]=result}else delete next.items[id];await persist(next);return respond(res,200,result)}return err(res,404,'Not found')};
 return http.createServer((req,res)=>{chain=chain.then(()=>run(req,res)).catch(()=>{if(!res.headersSent)err(res,500,'Storage or server error');else res.destroy()})});
}
