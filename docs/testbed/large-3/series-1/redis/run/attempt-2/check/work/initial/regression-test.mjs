import assert from 'node:assert/strict';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const dir=await mkdtemp(path.join(os.tmpdir(),'redis-repair-'));
const probe=net.createServer(); await new Promise(r=>probe.listen(0,'127.0.0.1',r)); const port=probe.address().port; await new Promise(r=>probe.close(r));
const server=spawn(process.execPath,['index.mjs','--port',String(port),'--dir',dir],{stdio:'inherit'});
async function connect(){for(let i=0;i<100;i++){try {const s=net.createConnection(port,'127.0.0.1'); await new Promise((r,j)=>{s.once('connect',r);s.once('error',j)});return s}catch{await new Promise(r=>setTimeout(r,20))}}throw Error('server did not start')}
function client(s){let pending=Buffer.alloc(0), wait=[];s.on('data',b=>{pending=Buffer.concat([pending,b]);while(wait.length){let p=parse(pending,0);if(!p)break;pending=pending.subarray(p[1]);wait.shift()(p[0])}});return (...args)=>new Promise(r=>{wait.push(r);s.write('*'+args.length+'\r\n'+args.map(x=>{let b=Buffer.from(x);return '$'+b.length+'\r\n'+b+'\r\n'}).join(''))})}
function parse(b,p){if(p>=b.length)return;let e=b.indexOf('\r\n',p);if(e<0)return;let t=String.fromCharCode(b[p]),n=b.subarray(p+1,e).toString(),q=e+2;if(t==='+'||t==='-'||t===':')return [t+n,q];if(t==='$'){let len=Number(n);if(len<0)return [null,q];if(b.length<q+len+2)return;return [b.subarray(q,q+len).toString(),q+len+2]}if(t==='*'){let len=Number(n);if(len<0)return [null,q];let a=[];for(let i=0;i<len;i++){let v=parse(b,q);if(!v)return;a.push(v[0]);q=v[1]}return [a,q]}}
let a,b;try{a=await connect();b=await connect();let A=client(a),B=client(b);
assert.equal(await B('SET','w','0'),'+OK');assert.equal(await A('WATCH','w'),'+OK');assert.equal(await B('SET','w','1'),'+OK');assert.equal(await A('WATCH','w'),'+OK');assert.equal(await A('MULTI'),'+OK');assert.equal(await A('GET','w'),'+QUEUED');assert.equal(await A('EXEC'),null);
assert.equal(await A('WATCH','w'),'+OK');assert.equal(await A('MULTI'),'+OK');assert.equal(await A('UNWATCH'),'+QUEUED');assert.equal(await B('SET','w','2'),'+OK');assert.equal(await A('GET','w'),'+QUEUED');assert.equal(await A('EXEC'),null);
assert.equal(await A('WATCH','w'),'+OK');assert.equal(await A('MULTI'),'+OK');assert.equal(await A('UNWATCH'),'+QUEUED');assert.equal(await A('GET','w'),'+QUEUED');assert.deepEqual(await A('EXEC'),['+OK','2']);
assert.equal(await A('WATCH','w'),'+OK');assert.equal(await B('SET','w','3'),'+OK');assert.equal(await A('UNWATCH'),'+OK');assert.equal(await A('MULTI'),'+OK');assert.equal(await A('GET','w'),'+QUEUED');assert.deepEqual(await A('EXEC'),['3']);
assert.equal(await A('WATCH','w'),'+OK');assert.equal(await A('MULTI'),'+OK');assert.equal(await A('SET','x','a'),'+QUEUED');assert.equal(await A('DISCARD'),'+OK');assert.equal(await B('SET','w','4'),'+OK');assert.equal(await A('MULTI'),'+OK');assert.equal(await A('GET','x'),'+QUEUED');assert.deepEqual(await A('EXEC'),[null]);
assert.equal(await A('RPUSH','range','a','b','c'),':3');
for(const index of ['00','-0','9223372036854775808','-9223372036854775809','+1','01','-01','1.0','']) {
  assert.match(await A('LRANGE','range',index,'-1'), /^-ERR /);
  assert.match(await A('LRANGE','range','0',index), /^-ERR /);
}
assert.match(await A('LRANGE','missing','00','-1'), /^-ERR /);
assert.deepEqual(await A('LRANGE','range','-9223372036854775808','9223372036854775807'),['a','b','c']);
assert.deepEqual(await A('LRANGE','range','9223372036854775807','9223372036854775807'),[]);
assert.deepEqual(await A('LRANGE','range','0','-9223372036854775808'),[]);
assert.deepEqual(await A('LRANGE','range','-2','-1'),['b','c']);
assert.deepEqual(await A('LRANGE','range','-8','1'),['a','b']);
assert.deepEqual(await A('LRANGE','range','2','1'),[]);
assert.equal(await A('MSET','a','1','b','2'),'+OK');assert.deepEqual(await A('MGET','a','b'),['1','2']);assert.equal(await A('INCR','a'),':2');assert.equal(await A('HSET','h','f','v'),':1');assert.equal(await A('HGET','h','f'),'v');assert.equal(await A('LPUSH','l','a','b'),':2');assert.deepEqual(await A('LRANGE','l','0','-1'),['b','a']);assert.equal(await A('SADD','s','x','y'),':2');assert.equal(await A('SCARD','s'),':2');assert.equal(await A('SAVE'),'+OK');console.log('regression and local smoke checks passed');
}finally{a?.destroy();b?.destroy();server.kill('SIGTERM');await new Promise(r=>server.once('exit',r));await rm(dir,{recursive:true,force:true})}
