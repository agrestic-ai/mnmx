import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const port = Number(args[args.indexOf('--port') + 1]);
const dir = args[args.indexOf('--dir') + 1];
if (!Number.isInteger(port) || !dir) throw new Error('Usage: node index.mjs --port N --dir DIR');
const file = path.join(dir, 'state.json');
const db = new Map(), versions = new Map();
const id = b => b.toString('base64');
const bytes = s => Buffer.from(s, 'base64');
const bump = k => versions.set(k, (versions.get(k) || 0) + 1);
function lookup(k) {
  const e = db.get(k);
  if (e && e.expire !== null && e.expire <= Date.now()) { db.delete(k); bump(k); return undefined; }
  return e;
}
function save() {
  for (const k of db.keys()) lookup(k);
  const rows = [...db].map(([k,e]) => [k,e.type,e.expire, e.type === 'string' ? id(e.value) : e.type === 'list' ? e.value.map(id) : e.type === 'set' ? [...e.value] : [...e.value].map(([f,v]) => [f,id(v)])]);
  const tmp = file + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, JSON.stringify(rows)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
  const dfd = fs.openSync(dir, 'r'); try { fs.fsyncSync(dfd); } finally { fs.closeSync(dfd); }
}
if (fs.existsSync(file)) {
  for (const [k,type,expire,v] of JSON.parse(fs.readFileSync(file,'utf8'))) {
    const value = type === 'string' ? bytes(v) : type === 'list' ? v.map(bytes) : type === 'set' ? new Set(v) : new Map(v.map(([f,b]) => [f,bytes(b)]));
    db.set(k,{type,expire,value});
  }
}
const simple = s => ({kind:'simple',s});
const error = s => ({kind:'error',s});
const nullArray = {kind:'nullArray'};
const wrong = error('WRONGTYPE Operation against a key holding the wrong kind of value');
const syntax = error('ERR syntax error');
const intError = error('ERR value is not an integer or out of range');
const MAX = 9223372036854775807n, MIN = -9223372036854775808n;
function integer(b) {
  const s = b.toString('latin1');
  if (!/^(0|-?[1-9][0-9]*)$/.test(s)) return null;
  try { const n = BigInt(s); return n >= MIN && n <= MAX ? n : null; } catch { return null; }
}
function encode(v) {
  if (v === null) return Buffer.from('$-1\r\n');
  if (Buffer.isBuffer(v)) return Buffer.concat([Buffer.from(`$${v.length}\r\n`),v,Buffer.from('\r\n')]);
  if (typeof v === 'number' || typeof v === 'bigint') return Buffer.from(`:${v}\r\n`);
  if (Array.isArray(v)) return Buffer.concat([Buffer.from(`*${v.length}\r\n`), ...v.map(encode)]);
  if (v.kind === 'nullArray') return Buffer.from('*-1\r\n');
  return Buffer.from(`${v.kind === 'error' ? '-' : '+'}${v.s}\r\n`);
}
function parse(buf, start=0) {
  if (start >= buf.length) return null;
  const end = buf.indexOf('\r\n',start); if (end < 0) return null;
  const prefix = buf[start]; const head = buf.toString('ascii',start+1,end);
  if (prefix === 42) {
    if (!/^[0-9]+$/.test(head)) throw Error('invalid array');
    const n = Number(head); if (n > 1000000) throw Error('array too large');
    let pos=end+2, a=[];
    for(let i=0;i<n;i++) { const p=parse(buf,pos); if(!p) return null; a.push(p.value); pos=p.pos; }
    return {value:a,pos};
  }
  if (prefix === 36) {
    if (!/^[0-9]+$/.test(head)) throw Error('invalid bulk');
    const n=Number(head), pos=end+2; if (!Number.isSafeInteger(n) || n > 536870912) throw Error('bulk too large');
    if(buf.length < pos+n+2) return null;
    if(buf[pos+n] !== 13 || buf[pos+n+1] !== 10) throw Error('invalid bulk terminator');
    return {value:buf.subarray(pos,pos+n),pos:pos+n+2};
  }
  // Inline requests are useful for simple interactive clients.
  const line=buf.subarray(start,end).toString();
  return {value:line.trim().split(/\s+/).filter(Boolean).map(x=>Buffer.from(x)),pos:end+2};
}
const arities = {ping:[1,2],echo:[2,2],set:[3,Infinity],get:[2,2],mset:[3,Infinity],mget:[2,Infinity],incr:[2,2],del:[2,Infinity],exists:[2,Infinity],type:[2,2],hset:[4,Infinity],hget:[3,3],hgetall:[2,2],hdel:[3,Infinity],lpush:[3,Infinity],rpush:[3,Infinity],lrange:[4,4],lpop:[2,2],rpop:[2,2],sadd:[3,Infinity],srem:[3,Infinity],scard:[2,2],smembers:[2,2],pexpire:[3,3],pttl:[2,2],persist:[2,2],multi:[1,1],exec:[1,1],discard:[1,1],watch:[2,Infinity],unwatch:[1,1],save:[1,1]};
function execute(c, a, fromExec=false) {
  if (!Array.isArray(a) || !a.length || a.some(x=>!Buffer.isBuffer(x))) return error('ERR Protocol error');
  const cmd = a[0].toString('ascii').toLowerCase();
  if (!arities[cmd]) return error(`ERR unknown command '${cmd}'`);
  const [min,max] = arities[cmd];
  if (a.length < min || a.length > max || (cmd === 'mset' && a.length % 2 !== 1) || (cmd === 'hset' && a.length % 2 !== 0)) return error(`ERR wrong number of arguments for '${cmd}' command`);
  if (cmd === 'multi') { if(c.queue) return error('ERR MULTI calls can not be nested'); c.queue=[]; return simple('OK'); }
  if (cmd === 'discard') { if(!c.queue) return error('ERR DISCARD without MULTI'); c.queue=null; c.watches.clear(); return simple('OK'); }
  if (cmd === 'exec') {
    if(!c.queue) return error('ERR EXEC without MULTI');
    const q=c.queue; c.queue=null;
    let changed=false; for(const [k,v] of c.watches) { lookup(k); if((versions.get(k)||0)!==v) changed=true; }
    c.watches.clear(); if(changed) return nullArray;
    return q.map(item=>execute(c,item,true));
  }
  if (cmd === 'watch') { if(c.queue) return error('ERR WATCH inside MULTI is not allowed'); for(const b of a.slice(1)) {const k=id(b); lookup(k); if(!c.watches.has(k)) c.watches.set(k,versions.get(k)||0);} return simple('OK'); }
  if (cmd === 'unwatch' && !c.queue) {c.watches.clear(); return simple('OK');}
  if (c.queue && !fromExec) { c.queue.push(a); return simple('QUEUED'); }
  if (cmd === 'unwatch') {c.watches.clear(); return simple('OK');}
  if (cmd === 'ping') return a.length===1 ? simple('PONG') : a[1];
  if (cmd === 'echo') return a[1];
  if (cmd === 'save') { try { save(); return simple('OK'); } catch { return error('ERR Failed to save database'); } }
  if (cmd === 'mset') {for(let i=1;i<a.length;i+=2){const k=id(a[i]); db.set(k,{type:'string',value:a[i+1],expire:null}); bump(k);} return simple('OK');}
  if (cmd === 'mget') return a.slice(1).map(b=>{const e=lookup(id(b)); return e?.type==='string' ? e.value : null;});
  if (cmd === 'del' || cmd === 'exists') {let count=0; for(const b of a.slice(1)){const k=id(b); if(lookup(k)){count++; if(cmd==='del'){db.delete(k);bump(k);}}} return count;}
  const k=id(a[1]); let e=lookup(k);
  if (cmd === 'type') return simple(e?.type || 'none');
  if (cmd === 'set') {
    let condition=null, px=null;
    for(let i=3;i<a.length;i++) {const opt=a[i].toString('ascii').toLowerCase(); if((opt==='nx'||opt==='xx') && !condition) condition=opt; else if(opt==='px' && px===null && i+1<a.length) {const n=integer(a[++i]); if(n===null) return intError; if(n<=0n) return error('ERR invalid expire time in \'set\' command'); px=n;} else return syntax;}
    if((condition==='nx' && e)||(condition==='xx' && !e)) return null;
    const deadline=px===null ? null : Date.now()+Number(px); db.set(k,{type:'string',value:a[2],expire:deadline}); bump(k); return simple('OK');
  }
  if (cmd === 'pexpire') {const n=integer(a[2]); if(n===null) return intError; if(!e) return 0; if(n<=0n) db.delete(k); else e.expire=Date.now()+Number(n); bump(k); return 1;}
  if (cmd === 'pttl') return !e ? -2 : e.expire===null ? -1 : Math.max(0,e.expire-Date.now());
  if (cmd === 'persist') {if(!e || e.expire===null) return 0; e.expire=null; bump(k); return 1;}
  const type = ['get','incr'].includes(cmd) ? 'string' : cmd.startsWith('h') ? 'hash' : ['lpush','rpush','lrange','lpop','rpop'].includes(cmd) ? 'list' : 'set';
  if(e && e.type!==type) return wrong;
  if(cmd==='get') return e?.value ?? null;
  if(cmd==='incr') {const n=e ? integer(e.value) : 0n; if(n===null) return intError; if(n===MAX) return error('ERR increment or decrement would overflow'); const v=n+1n; if(e) e.value=Buffer.from(String(v)); else db.set(k,{type:'string',value:Buffer.from(String(v)),expire:null}); bump(k); return v;}
  if(cmd==='hget') return e?.value.get(id(a[2])) ?? null;
  if(cmd==='hgetall') return e ? [...e.value].flatMap(([f,v])=>[bytes(f),v]) : [];
  if(cmd==='hset') {if(!e){e={type,value:new Map(),expire:null};db.set(k,e);} let count=0; for(let i=2;i<a.length;i+=2){const f=id(a[i]); if(!e.value.has(f)) count++; e.value.set(f,a[i+1]);} bump(k); return count;}
  if(cmd==='hdel') {let count=0; if(e){for(const b of a.slice(2)) if(e.value.delete(id(b))) count++; if(count){if(!e.value.size) db.delete(k);bump(k);}} return count;}
  if(cmd==='lpush'||cmd==='rpush') {if(!e){e={type,value:[],expire:null};db.set(k,e);} for(const b of a.slice(2)) cmd==='lpush'?e.value.unshift(b):e.value.push(b); bump(k); return e.value.length;}
  if(cmd==='lrange') {let start=integer(a[2]), end=integer(a[3]); if(start===null||end===null) return intError; const v=e?.value || [], len=BigInt(v.length); if(start<0n) start+=len; if(end<0n) end+=len; if(start<0n) start=0n; if(end>=len) end=len-1n; return start>end || start>=len || end<0n ? [] : v.slice(Number(start),Number(end)+1);}
  if(cmd==='lpop'||cmd==='rpop') {if(!e) return null; const v=cmd==='lpop'?e.value.shift():e.value.pop(); if(!e.value.length) db.delete(k); bump(k); return v;}
  if(cmd==='scard') return e?.value.size || 0;
  if(cmd==='smembers') return e ? [...e.value].map(bytes) : [];
  if(cmd==='sadd') {if(!e){e={type,value:new Set(),expire:null};db.set(k,e);} let n=0; for(const b of a.slice(2)){const x=id(b); if(!e.value.has(x)){e.value.add(x);n++;}} if(n) bump(k); return n;}
  if(cmd==='srem') {let n=0; if(e){for(const b of a.slice(2)) if(e.value.delete(id(b))) n++; if(n){if(!e.value.size) db.delete(k);bump(k);}} return n;}
  return error('ERR unknown command');
}
const server=net.createServer(socket=>{
  const c={queue:null,watches:new Map()}; let input=Buffer.alloc(0);
  socket.on('data',chunk=>{input=Buffer.concat([input,chunk]); try {while(input.length){const p=parse(input);if(!p) break;input=input.subarray(p.pos);socket.write(encode(execute(c,p.value)));}} catch {socket.end(encode(error('ERR Protocol error')));}});
  socket.on('error',()=>{});
});
server.listen(port,'127.0.0.1');
process.on('SIGTERM',()=>{try {save();} catch(err){console.error(err);process.exitCode=1;} server.close(()=>process.exit()); for(const s of sockets) s.destroy();});
const sockets=new Set(); server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));});
