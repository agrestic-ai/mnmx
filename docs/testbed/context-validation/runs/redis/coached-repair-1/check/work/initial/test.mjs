import {spawn} from 'node:child_process'; import net from 'node:net'; import {mkdtempSync,rmSync} from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
const dir=mkdtempSync(path.join(os.tmpdir(),'slice-')), port=24000+Math.floor(Math.random()*10000);let proc;
async function start(){proc=spawn(process.execPath,['index.mjs','--port',String(port),'--dir',dir],{stdio:'inherit'});for(let i=0;i<100;i++){try{return await connect();}catch{await new Promise(r=>setTimeout(r,20));}}throw Error('startup');}
function connect(){return new Promise((resolve,reject)=>{const s=net.createConnection(port,'127.0.0.1');s.once('error',reject);s.once('connect',()=>{s.removeListener('error',reject);resolve(new Client(s));});});}
class Client {constructor(s){this.s=s;this.buf=Buffer.alloc(0);this.wait=[];s.on('data',b=>{this.buf=Buffer.concat([this.buf,b]);this.drain();});} drain(){while(this.wait.length){const p=parse(this.buf,0);if(!p)return;this.buf=this.buf.subarray(p[1]);this.wait.shift()(p[0]);}} send(...a){const b=Buffer.concat([Buffer.from(`*${a.length}\r\n`),...a.flatMap(v=>{v=Buffer.isBuffer(v)?v:Buffer.from(String(v));return [Buffer.from(`$${v.length}\r\n`),v,Buffer.from('\r\n')];})]);this.s.write(b);return new Promise(r=>{this.wait.push(r);this.drain();});}}
const nullArray = Symbol('RESP2 null array');
function parse(b,p){let i=b.indexOf('\r\n',p);if(i<0)return null;let t=String.fromCharCode(b[p]),v=b.subarray(p+1,i).toString(),pos=i+2;if(t==='+')return [v,pos];if(t==='-')return [new Error(v),pos];if(t===':')return [BigInt(v),pos];if(t==='$'){let n=Number(v);if(n<0)return [null,pos];if(b.length<pos+n+2)return null;return [b.subarray(pos,pos+n),pos+n+2];}if(t==='*'){let n=Number(v);if(n<0)return [nullArray,pos];let a=[];for(let j=0;j<n;j++){let r=parse(b,pos);if(!r)return null;a.push(r[0]);pos=r[1];}return [a,pos];}throw Error('parse');}
const txt=x=>x?.toString();
async function verifyUnwatch(client, writer) {
  const watchedKey = 'unwatch:watched';
  const resultKey = 'unwatch:result';

  assert.equal(await client.send('WATCH', watchedKey), 'OK');
  assert.equal(await client.send('MULTI'), 'OK');
  assert.equal(await client.send('UNWATCH'), 'QUEUED');
  assert.equal(await client.send('SET', resultKey, 'aborted'), 'QUEUED');
  assert.equal(await writer.send('SET', watchedKey, 'changed'), 'OK');
  assert.equal(await client.send('EXEC'), nullArray);
  assert.equal(await client.send('GET', resultKey), null);

  assert.equal(await client.send('WATCH', watchedKey), 'OK');
  assert.equal(await client.send('MULTI'), 'OK');
  assert.equal(await client.send('SET', resultKey, 'committed'), 'QUEUED');
  assert.equal(await client.send('UNWATCH'), 'QUEUED');
  assert.equal(await client.send('GET', resultKey), 'QUEUED');
  assert.deepEqual(await client.send('EXEC'), ['OK', 'OK', Buffer.from('committed')]);

  assert.equal(await client.send('WATCH', watchedKey), 'OK');
  assert.equal(await writer.send('SET', watchedKey, 'changed again'), 'OK');
  assert.equal(await client.send('UNWATCH'), 'OK');
  assert.equal(await client.send('MULTI'), 'OK');
  assert.equal(await client.send('GET', watchedKey), 'QUEUED');
  assert.deepEqual(await client.send('EXEC'), [Buffer.from('changed again')]);
}

async function verifySaveUsesExecTime(client) {
  const key = 'save:short-lived';
  assert.equal(await client.send('MULTI'), 'OK');
  assert.equal(await client.send('SET', key, 'live', 'PX', '1'), 'QUEUED');
  // Let real time pass between SET and SAVE inside a single EXEC.
  const interveningCommands = 25_000;
  const pingReplies = await Promise.all(
    Array.from({ length: interveningCommands }, () => client.send('PING')),
  );
  assert(pingReplies.every(reply => reply === 'QUEUED'));
  assert.equal(await client.send('SAVE'), 'QUEUED');
  assert.equal(await client.send('PTTL', key), 'QUEUED');
  assert.equal(await client.send('GET', key), 'QUEUED');

  const replies = await client.send('EXEC');
  assert.equal(replies.length, interveningCommands + 4);
  assert.equal(replies[0], 'OK');
  assert.equal(replies[interveningCommands], 'PONG');
  assert.deepEqual(replies.slice(-3), ['OK', 1n, Buffer.from('live')]);
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(await client.send('GET', key), null);
}

try {let c=await start(),d=await connect();const fragmented=new Promise(r=>c.wait.push(r)); c.s.write('*2\r\n$4\r\nEC'); await new Promise(r=>setTimeout(r,5)); c.s.write('HO\r\n$3\r\nabc\r\n'); assert.equal(txt(await fragmented),'abc'); const pipeline=await Promise.all([c.send('PING'),c.send('ECHO','pipeline')]); assert.equal(pipeline[0],'PONG'); assert.equal(txt(pipeline[1]),'pipeline'); const bin=Buffer.from([0,13,10,255]);assert.equal(await c.send('SET',bin,bin),'OK');assert.deepEqual(await c.send('GET',bin),bin);assert.equal((await c.send('GET')).message,"ERR wrong number of arguments for 'get' command");assert.equal(await c.send('MSET','a','1','b','2'),'OK');assert.equal(await c.send('INCR','a'),2n);assert.equal(await c.send('LPUSH','l','a','b'),2n);assert.deepEqual((await c.send('LRANGE','l',0,-1)).map(txt),['b','a']);assert.equal(await c.send('HSET','h','x','y','z','w'),2n);assert.equal(await c.send('SADD','s',bin,bin),1n);assert.equal(await c.send('PEXPIRE','a','8000000000000000513'),1n);let ttl=await c.send('PTTL','a');assert(ttl>0n&&ttl<=8000000000000000513n);await c.send('WATCH','a');await d.send('SET','a','4');await c.send('MULTI');await c.send('GET','a');assert.equal(await c.send('EXEC'),nullArray);await verifyUnwatch(c,d);await verifySaveUsesExecTime(c);await c.send('MULTI');await c.send('SET','short','live','PX','1');await c.send('PTTL','short');await c.send('GET','short');let vals=await c.send('EXEC');assert.equal(vals[0],'OK');assert(vals[1]>0n);assert.equal(txt(vals[2]),'live');assert.equal(await c.send('SAVE'),'OK');c.s.destroy();d.s.destroy();proc.kill('SIGTERM');await new Promise(r=>proc.once('exit',r));c=await start();assert.deepEqual(await c.send('GET',bin),bin);assert.equal(txt(await c.send('HGET','h','x')),'y');assert.equal(await c.send('SCARD','s'),1n);assert.deepEqual((await c.send('LRANGE','l',0,-1)).map(txt),['b','a']);c.s.destroy();proc.kill('SIGTERM');await new Promise(r=>proc.once('exit',r));console.log('behavioral tests passed');}finally{if(proc&&!proc.killed)proc.kill('SIGTERM');rmSync(dir,{recursive:true,force:true});}
