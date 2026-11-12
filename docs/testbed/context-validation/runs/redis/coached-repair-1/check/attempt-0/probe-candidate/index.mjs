import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2), port = Number(args[args.indexOf('--port')+1]), dir = args[args.indexOf('--dir')+1];
const file = path.join(dir, 'state.json');
const db = new Map(), versions = new Map();
const key = b => b.toString('base64'), bytes = k => Buffer.from(k, 'base64');
const simple = s => Buffer.from('+'+s+'\r\n'), error = s => Buffer.from('-'+s+'\r\n'), integer = n => Buffer.from(':'+n+'\r\n');
const bulk = b => b === null ? Buffer.from('$-1\r\n') : Buffer.concat([Buffer.from('$'+b.length+'\r\n'),b,Buffer.from('\r\n')]);
const array = a => a === null ? Buffer.from('*-1\r\n') : Buffer.concat([Buffer.from('*'+a.length+'\r\n'), ...a]);
const OK = () => simple('OK'), WRONG = () => error('WRONGTYPE Operation against a key holding the wrong kind of value');
const INTERR = () => error('ERR value is not an integer or out of range');
const MIN = -(1n<<63n), MAX = (1n<<63n)-1n;
function parseInt64(b) { let s=b.toString('latin1'); if (!/^(0|-?[1-9][0-9]*)$/.test(s)) return null; try { let n=BigInt(s); return n<MIN||n>MAX?null:n; } catch {return null;} }
function change(k) { versions.set(k,(versions.get(k)||0)+1); }
function lookup(k, now) { const e=db.get(k); if(e && e.exp !== null && e.exp<=now) { db.delete(k); change(k); return undefined; } return e; }
function put(k,e) { db.set(k,e); change(k); }
function remove(k) { if(db.delete(k)) {change(k);return true;} return false; }
function save(now) { const data=[]; for(const [k,e] of db) { if(!lookup(k,now)) continue; let v=e.type==='string'?e.value.toString('base64'):e.type==='list'?e.value.map(x=>x.toString('base64')):e.type==='set'?[...e.value]:[...e.value].map(([f,v])=>[f,v.toString('base64')]); if(e.type==='hash') v=[...e.value].map(([f,v])=>[f,v.toString('base64')]); data.push([k,e.type,e.exp===null?null:e.exp.toString(),v]); } const tmp=file+'.tmp'; const fd=fs.openSync(tmp,'w'); try {fs.writeFileSync(fd,JSON.stringify(data));fs.fsyncSync(fd);} finally {fs.closeSync(fd);} fs.renameSync(tmp,file); const dfd=fs.openSync(dir,'r');try {fs.fsyncSync(dfd);} finally {fs.closeSync(dfd);} }
try { for(const [k,type,exp,v] of JSON.parse(fs.readFileSync(file,'utf8'))) { const value=type==='string'?Buffer.from(v,'base64'):type==='list'?v.map(x=>Buffer.from(x,'base64')):type==='set'?new Set(v):new Map(v.map(([f,x])=>[f,Buffer.from(x,'base64')])); db.set(k,{type,exp:exp===null?null:BigInt(exp),value}); } } catch(e) { if(e.code!=='ENOENT') throw e; }
const arities={ping:[1,2],echo:[2,2],set:[3,Infinity],get:[2,2],mset:[3,Infinity],mget:[2,Infinity],incr:[2,2],del:[2,Infinity],exists:[2,Infinity],type:[2,2],hset:[4,Infinity],hget:[3,3],hgetall:[2,2],hdel:[3,Infinity],lpush:[3,Infinity],rpush:[3,Infinity],lrange:[4,4],lpop:[2,2],rpop:[2,2],sadd:[3,Infinity],srem:[3,Infinity],scard:[2,2],smembers:[2,2],pexpire:[3,3],pttl:[2,2],persist:[2,2],multi:[1,1],exec:[1,1],discard:[1,1],watch:[2,Infinity],unwatch:[1,1],save:[1,1]};
function run(c,a,now) {
 const cmd=a[0].toString().toLowerCase(), n=a.length, bounds=arities[cmd];
 if(!bounds) return error(`ERR unknown command '${cmd}'`);
 if(n<bounds[0]||n>bounds[1]||(cmd==='mset'&&n%2!==1)||(cmd==='hset'&&n%2!==0)) return error(`ERR wrong number of arguments for '${cmd}' command`);
 if(cmd==='multi') { if(c.queue!==null) return error('ERR MULTI calls can not be nested'); c.queue=[]; return OK(); }
 if(cmd==='exec') { if(c.queue===null) return error('ERR EXEC without MULTI'); const q=c.queue; c.queue=null; for(const [k,v] of c.watches) { lookup(k,now); if((versions.get(k)||0)!==v) {c.watches.clear();return array(null);} } c.watches.clear(); return array(q.map(x=>run(c,x,now))); }
 if(cmd==='discard') { if(c.queue===null) return error('ERR DISCARD without MULTI'); c.queue=null;c.watches.clear();return OK(); }
 if(cmd==='watch') { if(c.queue!==null) return error('ERR WATCH inside MULTI is not allowed'); for(const b of a.slice(1)) {const k=key(b);lookup(k,now);if(!c.watches.has(k))c.watches.set(k,versions.get(k)||0);} return OK(); }
 if(c.queue!==null) {c.queue.push(a);return simple('QUEUED');}
 if(cmd==='unwatch') {c.watches.clear();return OK();}
 if(cmd==='ping') return n===1?simple('PONG'):bulk(a[1]);
 if(cmd==='echo') return bulk(a[1]);
 if(cmd==='save') {try {save(now);return OK();} catch {return error('ERR Failed to save');}}
 if(cmd==='mset') { for(let i=1;i<n;i+=2) put(key(a[i]),{type:'string',value:a[i+1],exp:null}); return OK(); }
 if(cmd==='mget') return array(a.slice(1).map(b=>{let e=lookup(key(b),now);return bulk(e&&e.type==='string'?e.value:null);}));
 if(cmd==='del'||cmd==='exists') {let count=0;for(const b of a.slice(1)){let k=key(b), e=lookup(k,now);if(e){count++;if(cmd==='del')remove(k);}}return integer(count);}
 const k=key(a[1]), e=lookup(k,now);
 if(cmd==='type') return simple(e?e.type:'none');
 if(cmd==='set') { let condition=null,px=null; for(let i=3;i<n;i++) {const opt=a[i].toString().toLowerCase();if((opt==='nx'||opt==='xx')&&!condition) condition=opt; else if(opt==='px'&&px===null&&i+1<n){px=parseInt64(a[++i]);if(px===null)return INTERR();if(px<=0n)return error('ERR invalid expire time in \'set\' command');}else return error('ERR syntax error');} if((condition==='nx'&&e)||(condition==='xx'&&!e))return bulk(null);put(k,{type:'string',value:a[2],exp:px===null?null:now+px});return OK(); }
 if(cmd==='pexpire') {let ms=parseInt64(a[2]);if(ms===null)return INTERR();if(!e)return integer(0);if(ms<=0n)remove(k);else {e.exp=now+ms;change(k);}return integer(1);}
 if(cmd==='pttl') return integer(!e?-2:e.exp===null?-1:e.exp-now);
 if(cmd==='persist') {if(!e||e.exp===null)return integer(0);e.exp=null;change(k);return integer(1);}
 if(cmd==='get') return !e?bulk(null):e.type!=='string'?WRONG():bulk(e.value);
 if(cmd==='incr') {if(e&&e.type!=='string')return WRONG();let x=e?parseInt64(e.value):0n;if(x===null)return INTERR();if(x===MAX)return error('ERR increment or decrement would overflow');put(k,{type:'string',value:Buffer.from(String(x+1n)),exp:e?e.exp:null});return integer(x+1n);}
 const type=cmd.startsWith('h')?'hash':cmd.startsWith('l')||cmd.startsWith('rpop')||cmd.startsWith('rpush')?'list':'set';
 if(e&&e.type!==type)return WRONG();
 if(cmd==='hget')return bulk(e?.value.get(key(a[2]))??null);
 if(cmd==='hgetall')return array(e?[...e.value].flatMap(([f,v])=>[bulk(bytes(f)),bulk(v)]):[]);
 if(cmd==='hset') {const x=e??{type,exp:null,value:new Map()};let count=0;for(let i=2;i<n;i+=2){let f=key(a[i]);if(!x.value.has(f))count++;x.value.set(f,a[i+1]);}put(k,x);return integer(count);}
 if(cmd==='hdel') {let count=0;if(e) {for(const b of a.slice(2))if(e.value.delete(key(b)))count++;if(count){if(!e.value.size)remove(k);else change(k);}}return integer(count);}
 if(cmd==='lpush'||cmd==='rpush'){const x=e??{type,exp:null,value:[]};for(const b of a.slice(2))cmd==='lpush'?x.value.unshift(b):x.value.push(b);put(k,x);return integer(x.value.length);}
 if(cmd==='lrange') {let start=parseInt64(a[2]),end=parseInt64(a[3]);if(start===null||end===null)return INTERR();let len=BigInt(e?.value.length??0);if(start<0n)start+=len;if(end<0n)end+=len;if(start<0n)start=0n;if(end>=len)end=len-1n;return array(!e||start> end||end<0n||start>=len?[]:e.value.slice(Number(start),Number(end+1n)).map(bulk));}
 if(cmd==='lpop'||cmd==='rpop'){if(!e)return bulk(null);let v=cmd==='lpop'?e.value.shift():e.value.pop();if(!e.value.length)remove(k);else change(k);return bulk(v);}
 if(cmd==='scard')return integer(e?.value.size??0);
 if(cmd==='smembers')return array(e?[...e.value].map(x=>bulk(bytes(x))):[]);
 if(cmd==='sadd') {const x=e??{type,exp:null,value:new Set()};let count=0;for(const b of a.slice(2)){let v=key(b);if(!x.value.has(v)){x.value.add(v);count++;}}if(count)put(k,x);return integer(count);}
 if(cmd==='srem') {let count=0;if(e){for(const b of a.slice(2))if(e.value.delete(key(b)))count++;if(count){if(!e.value.size)remove(k);else change(k);}}return integer(count);}
 return error('ERR unknown command');
}
function parse(buf) { if(buf.length<4)return null; if(buf[0]!==42) throw Error('protocol');let i=buf.indexOf('\r\n');if(i<0)return null;let count=Number(buf.subarray(1,i).toString());if(!Number.isSafeInteger(count)||count<=0)throw Error('protocol');let pos=i+2,a=[];for(let j=0;j<count;j++){if(pos>=buf.length)return null;if(buf[pos]!==36)throw Error('protocol');i=buf.indexOf('\r\n',pos);if(i<0)return null;let len=Number(buf.subarray(pos+1,i).toString());if(!Number.isSafeInteger(len)||len<0)throw Error('protocol');pos=i+2;if(buf.length<pos+len+2)return null;if(buf[pos+len]!==13||buf[pos+len+1]!==10)throw Error('protocol');a.push(Buffer.from(buf.subarray(pos,pos+len)));pos+=len+2;}return {a,pos}; }
const server=net.createServer(s=>{let pending=Buffer.alloc(0),c={queue:null,watches:new Map()};s.on('data',chunk=>{pending=Buffer.concat([pending,chunk]);try{while(true){const p=parse(pending);if(!p)break;pending=pending.subarray(p.pos);s.write(run(c,p.a,BigInt(Date.now())));}}catch{s.end(error('ERR Protocol error'));}});s.on('error',()=>{});});
server.listen(port,'127.0.0.1');
process.on('SIGTERM',()=>{try{save(BigInt(Date.now()));}finally{server.close();process.exit(0);}});
