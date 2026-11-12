import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

function request(...parts) { const args=parts.map(x=>Buffer.isBuffer(x)?x:Buffer.from(String(x))); return Buffer.concat([Buffer.from(`*${args.length}\r\n`),...args.flatMap(b=>[Buffer.from(`$${b.length}\r\n`),b,Buffer.from('\r\n')])]); }
function parse(buf,p=0){const end=buf.indexOf('\r\n',p); if(end<0)return null; const tag=String.fromCharCode(buf[p]), s=buf.toString('utf8',p+1,end); let next=end+2;
 if(tag==='+'||tag==='-'||tag===':') return {value:tag===':'?Number(s):tag==='-'?new Error(s):s,pos:next};
 const n=Number(s); if(n===-1)return {value:null,pos:next};
 if(tag==='$'){if(buf.length<next+n+2)return null;return {value:buf.subarray(next,next+n),pos:next+n+2};}
 if(tag==='*'){const out=[];for(let i=0;i<n;i++){const r=parse(buf,next);if(!r)return null;out.push(r.value);next=r.pos;}return {value:out,pos:next};} throw Error('bad response');}
async function client(port){const s=net.createConnection({port,host:'127.0.0.1'});await once(s,'connect');let buf=Buffer.alloc(0), wait=[];s.on('data',b=>{buf=Buffer.concat([buf,b]);while(wait.length){const r=parse(buf);if(!r)break;buf=buf.subarray(r.pos);wait.shift()(r.value);}});return {s,send(...a){const result=new Promise(resolve=>wait.push(resolve));s.write(request(...a));return result;},raw(b){const result=new Promise(resolve=>wait.push(resolve));s.write(b);return result;}};}
async function start(dir,port){const child=spawn(process.execPath,['index.mjs','--port',String(port),'--dir',dir],{stdio:'pipe'});let last;for(let i=0;i<100;i++){try{const c=await client(port);c.s.destroy();return child;}catch(e){last=e;await new Promise(r=>setTimeout(r,20));}}throw last;}
async function stop(child){const done=once(child,'exit');child.kill('SIGTERM');await done;}
const text=x=>Buffer.isBuffer(x)?x.toString():x;
test('RESP2 commands, transactions, expiry and durable restart',async t=>{const dir=mkdtempSync(path.join(tmpdir(),'slice-')); const port=24000+Math.floor(Math.random()*15000); let child=await start(dir,port); let a=await client(port),b=await client(port); t.after(async()=>{a.s.destroy();b.s.destroy();if(child.exitCode===null)await stop(child);rmSync(dir,{recursive:true,force:true});});
 const binary=Buffer.from([0,13,10,255]); const frame=request('SeT',binary,binary); const first=a.raw(frame.subarray(0,5));a.s.write(frame.subarray(5));assert.equal(await first,'OK');assert.deepEqual(await a.send('GET',binary),binary);
 assert.deepEqual(await a.send('MSET','a','1','b','2'),'OK');assert.deepEqual((await a.send('MGET','a','missing','b')).map(text),['1',null,'2']);assert.equal(await a.send('INCR','a'),2);assert.equal((await a.send('INCR','b')).valueOf(),3);
 await a.send('SET','max','9223372036854775807');assert.match((await a.send('INCR','max')).message,/overflow/);assert.equal(text(await a.send('GET','max')),'9223372036854775807');
 assert.equal(await a.send('HSET','h','x','1','y','2','x','3'),2);assert.equal(text(await a.send('HGET','h','x')),'3');assert.equal(await a.send('HDEL','h','x','x'),1);assert.match((await a.send('GET','h')).message,/WRONGTYPE/);assert.equal(await a.send('HDEL','h','y'),1);assert.equal(await a.send('TYPE','h'),'none');
 assert.equal(await a.send('LPUSH','l','a','b','c'),3);assert.deepEqual((await a.send('LRANGE','l','-2','-1')).map(text),['b','a']);assert.equal(text(await a.send('RPOP','l')),'a');
 assert.equal(await a.send('SADD','s',binary,'x','x'),2);assert.equal(await a.send('SREM','s','x','x'),1);assert.deepEqual(await a.send('SMEMBERS','s'),[binary]);
 assert.equal(await a.send('SET','exp','x','PX','10000'),'OK');assert.ok((await a.send('PTTL','exp'))>0);assert.equal(await a.send('PERSIST','exp'),1);assert.equal(await a.send('PTTL','exp'),-1);assert.equal(await a.send('PEXPIRE','exp',0),1);assert.equal(await a.send('PTTL','exp'),-2);
 assert.equal(await a.send('WATCH','a'),'OK');assert.equal(await a.send('MULTI'),'OK');assert.equal(await a.send('INCR','a'),'QUEUED');assert.equal(await b.send('SET','a','8'),'OK');assert.equal(await a.send('EXEC'),null);assert.equal(text(await a.send('GET','a')),'8');
 await a.send('MULTI');await a.send('INCR','a');await a.send('GET','a');const result=await a.send('EXEC');assert.deepEqual(result.map(text),[9,'9']);assert.equal(await a.send('SET','deadline','v','PX',300),'OK');assert.equal(await a.send('HSET','durable-h','f','v'),1);assert.equal(await a.send('SAVE'),'OK');
 a.s.destroy();b.s.destroy();await stop(child);child=await start(dir,port);a=await client(port);b=await client(port);assert.deepEqual(await a.send('GET',binary),binary);assert.deepEqual((await a.send('LRANGE','l',0,-1)).map(text),['c','b']);assert.deepEqual(await a.send('SMEMBERS','s'),[binary]);assert.equal(text(await a.send('GET','a')),'9');assert.equal(text(await a.send('HGET','durable-h','f')),'v');await new Promise(r=>setTimeout(r,350));assert.equal(await a.send('GET','deadline'),null);
});

test('pipelining, key semantics, conditions and discarded transactions',async t=>{const dir=mkdtempSync(path.join(tmpdir(),'slice-'));const port=24000+Math.floor(Math.random()*15000);const child=await start(dir,port);const a=await client(port);t.after(async()=>{a.s.destroy();await stop(child);rmSync(dir,{recursive:true,force:true});});
 const one=a.send('PING');const two=a.send('ECHO',Buffer.from([0,13,10]));const three=a.send('SET','key','v','NX');assert.equal(await one,'PONG');assert.deepEqual(await two,Buffer.from([0,13,10]));assert.equal(await three,'OK');assert.equal(await a.send('SET','key','new','NX'),null);assert.equal(await a.send('EXISTS','key','key','missing'),2);assert.equal(await a.send('DEL','key','key'),1);assert.equal(await a.send('SET','key','v','XX'),null);assert.match((await a.send('GET')).message,/wrong number of arguments for 'get'/);
 await a.send('MULTI');await a.send('SET','key','queued');assert.equal(await a.send('DISCARD'),'OK');assert.equal(await a.send('GET','key'),null);
});
