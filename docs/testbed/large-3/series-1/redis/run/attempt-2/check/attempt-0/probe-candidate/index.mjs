import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
const args=process.argv.slice(2), port=Number(args[args.indexOf('--port')+1]), dir=args[args.indexOf('--dir')+1];
const file=path.join(dir,'state.json');
let db=new Map(), versions=new Map();
const id=b=>b.toString('base64'), buf=s=>Buffer.from(s,'base64');
try { const data=JSON.parse(fs.readFileSync(file,'utf8')); for(const [k,v] of data) { if(v.type==='hash') v.value=new Map(v.value); else if(v.type==='set') v.value=new Set(v.value); db.set(k,v); } } catch(e) { if(e.code!=='ENOENT') console.error(e); }
function save(){const data=[...db].map(([k,v])=>[k,{...v,value:v.type==='hash'||v.type==='set'?[...v.value]:v.value}]); const tmp=file+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(data)); fs.renameSync(tmp,file);}
function touch(k){versions.set(k,(versions.get(k)||0)+1)}
function get(k){const v=db.get(k); if(v && v.expire!==null && v.expire<=Date.now()){db.delete(k);touch(k);return undefined} return v}
function set(k,type,value,expire=null){db.set(k,{type,value,expire});touch(k)}
const simple=s=>Buffer.from('+'+s+'\r\n'), err=s=>Buffer.from('-'+s+'\r\n'), integer=n=>Buffer.from(':'+n+'\r\n'), bulk=b=>b===null?Buffer.from('$-1\r\n'):Buffer.concat([Buffer.from('$'+b.length+'\r\n'),b,Buffer.from('\r\n')]), array=a=>a===null?Buffer.from('*-1\r\n'):Buffer.concat([Buffer.from('*'+a.length+'\r\n'),...a]);
const ok=simple('OK'), wrong=err('WRONGTYPE Operation against a key holding the wrong kind of value');
function execute(a,c,fromExec=false){let cmd=a[0]?.toString().toLowerCase()||'', n=a.length, k=n>1?id(a[1]):''; const arity=()=>err(`ERR wrong number of arguments for '${cmd}' command`); const bad=()=>err('ERR value is not an integer or out of range');
if(cmd==='multi'){if(n!==1)return arity();if(c.multi)return err('ERR MULTI calls can not be nested');c.multi=[];return ok}
if(cmd==='exec'){if(n!==1)return arity();if(!c.multi)return err('ERR EXEC without MULTI');let q=c.multi;c.multi=null;let dirty=[...c.watch].some(([key,v])=>{get(key);return (versions.get(key)||0)!==v});c.watch.clear();return dirty?array(null):array(q.map(x=>execute(x,c,true)))}
if(cmd==='discard'){if(n!==1)return arity();if(!c.multi)return err('ERR DISCARD without MULTI');c.multi=null;c.watch.clear();return ok}
if(cmd==='watch'){if(n<2)return arity();if(c.multi)return err('ERR WATCH inside MULTI is not allowed');for(const x of a.slice(1)){let key=id(x);get(key);if(!c.watch.has(key))c.watch.set(key,versions.get(key)||0)}return ok}
if(c.multi&&!fromExec){c.multi.push(a);return simple('QUEUED')}
if(cmd==='unwatch'){if(n!==1)return arity();c.watch.clear();return ok}
if(cmd==='ping'){if(n===1)return simple('PONG');if(n===2)return bulk(a[1]);return arity()}
if(cmd==='echo')return n===2?bulk(a[1]):arity();
if(cmd==='save'){if(n!==1)return arity();try{save();return ok}catch{return err('ERR Error saving DB on disk')}}
if(cmd==='set'){if(n<3)return arity();let nx=false,xx=false,px=null;for(let i=3;i<n;i++){let opt=a[i].toString().toLowerCase();if(opt==='nx'&&!nx&&!xx)nx=true;else if(opt==='xx'&&!nx&&!xx)xx=true;else if(opt==='px'&&i+1<n){let s=a[++i].toString();if(!/^-?\d+$/.test(s))return bad();px=Number(s);if(!Number.isSafeInteger(px)||px<=0)return err('ERR invalid expire time in \'set\' command')}else return err('ERR syntax error')}let old=get(k);if((nx&&old)||(xx&&!old))return bulk(null);set(k,'string',id(a[2]),px===null?null:Date.now()+px);return ok}
if(cmd==='get'){if(n!==2)return arity();let v=get(k);return !v?bulk(null):v.type!=='string'?wrong:bulk(buf(v.value))}
if(cmd==='mset'){if(n<3||n%2!==1)return arity();for(let i=1;i<n;i+=2)set(id(a[i]),'string',id(a[i+1]));return ok}
if(cmd==='mget'){if(n<2)return arity();return array(a.slice(1).map(x=>{let v=get(id(x));return bulk(v?.type==='string'?buf(v.value):null)}))}
if(cmd==='incr'){if(n!==2)return arity();let v=get(k);if(v&&v.type!=='string')return wrong;let s=v?buf(v.value).toString():'0';if(!/^(0|-?[1-9][0-9]*)$/.test(s))return bad();let x;try{x=BigInt(s)}catch{return bad()}const min=-(1n<<63n),max=(1n<<63n)-1n;if(x<min||x>max)return bad();if(x===max)return err('ERR increment or decrement would overflow');x++;set(k,'string',id(Buffer.from(String(x))),v?.expire??null);return integer(x)}
if(cmd==='del'||cmd==='exists'){if(n<2)return arity();let count=0;for(const x of a.slice(1)){let key=id(x),v=get(key);if(v){count++;if(cmd==='del'){db.delete(key);touch(key)}}}return integer(count)}
if(cmd==='type'){if(n!==2)return arity();return simple(get(k)?.type||'none')}
if(cmd==='pexpire'){if(n!==3)return arity();let s=a[2].toString();if(!/^-?\d+$/.test(s)||!Number.isSafeInteger(Number(s)))return bad();let v=get(k);if(!v)return integer(0);let ms=Number(s);if(ms<=0)db.delete(k);else v.expire=Date.now()+ms;touch(k);return integer(1)}
if(cmd==='pttl'){if(n!==2)return arity();let v=get(k);return integer(!v?-2:v.expire===null?-1:Math.max(0,v.expire-Date.now()))}
if(cmd==='persist'){if(n!==2)return arity();let v=get(k);if(!v||v.expire===null)return integer(0);v.expire=null;touch(k);return integer(1)}
let types={hset:'hash',hget:'hash',hgetall:'hash',hdel:'hash',lpush:'list',rpush:'list',lrange:'list',lpop:'list',rpop:'list',sadd:'set',srem:'set',scard:'set',smembers:'set'};let type=types[cmd];if(!type)return err(`ERR unknown command '${cmd}'`);
if((['hget','lrange'].includes(cmd)&&n!==(cmd==='hget'?3:4))||(['hgetall','lpop','rpop','scard','smembers'].includes(cmd)&&n!==2)||(['hdel','lpush','rpush','sadd','srem'].includes(cmd)&&n<3)||(cmd==='hset'&&(n<4||n%2!==0)))return arity();
let rangeIndices;if(cmd==='lrange'){rangeIndices=[];for(const arg of a.slice(2)){let s=arg.toString();if(!/^(0|-?[1-9][0-9]*)$/.test(s))return bad();let x=BigInt(s);if(x<-(1n<<63n)||x>(1n<<63n)-1n)return bad();rangeIndices.push(x)}}
let v=get(k);if(v&&v.type!==type)return wrong;let create=()=>{if(!v){v={type,value:type==='hash'?new Map():type==='set'?new Set():[],expire:null};db.set(k,v)}return v.value};let val=v?.value;
if(cmd==='hset'){val=create();let count=0;for(let i=2;i<n;i+=2){let f=id(a[i]);if(!val.has(f))count++;val.set(f,id(a[i+1]))}touch(k);return integer(count)}
if(cmd==='hget')return bulk(val?.has(id(a[2]))?buf(val.get(id(a[2]))):null);
if(cmd==='hgetall')return array(val?[...val].flatMap(([f,x])=>[bulk(buf(f)),bulk(buf(x))]):[]);
if(cmd==='hdel'){let count=0;if(val)for(const x of a.slice(2))if(val.delete(id(x)))count++;if(count){if(!val.size)db.delete(k);touch(k)}return integer(count)}
if(cmd==='lpush'||cmd==='rpush'){val=create();for(const x of a.slice(2))cmd==='lpush'?val.unshift(id(x)):val.push(id(x));touch(k);return integer(val.length)}
if(cmd==='lrange'){let len=BigInt(val?.length||0),[s,e]=rangeIndices;if(s<0n)s+=len;if(e<0n)e+=len;if(s<0n)s=0n;if(e>=len)e=len-1n;return array(s>e||s>=len?[]:val.slice(Number(s),Number(e+1n)).map(x=>bulk(buf(x))))}
if(cmd==='lpop'||cmd==='rpop'){if(!val?.length)return bulk(null);let x=cmd==='lpop'?val.shift():val.pop();if(!val.length)db.delete(k);touch(k);return bulk(buf(x))}
if(cmd==='sadd'){val=create();let count=0;for(const x of a.slice(2)){let m=id(x);if(!val.has(m)){val.add(m);count++}}if(count)touch(k);return integer(count)}
if(cmd==='srem'){let count=0;if(val)for(const x of a.slice(2))if(val.delete(id(x)))count++;if(count){if(!val.size)db.delete(k);touch(k)}return integer(count)}
if(cmd==='scard')return integer(val?.size||0);if(cmd==='smembers')return array(val?[...val].map(x=>bulk(buf(x))):[]);
}
function parse(b){let pos=0;function line(){let e=b.indexOf('\r\n',pos);if(e<0)throw 0;let s=b.subarray(pos,e).toString();pos=e+2;return s}function item(){if(pos>=b.length)throw 0;let t=b[pos++];if(t===42){let n=Number(line());if(!Number.isInteger(n)||n<0)throw 1;let out=[];for(let i=0;i<n;i++)out.push(item());return out}if(t===36){let n=Number(line());if(!Number.isInteger(n)||n<0)throw 1;if(pos+n+2>b.length)throw 0;let x=b.subarray(pos,pos+n);pos+=n;if(b[pos++]!==13||b[pos++]!==10)throw 1;return x}throw 1}let a=item();if(!Array.isArray(a)||!a.every(Buffer.isBuffer))throw 1;return [a,pos]}
const server=net.createServer(socket=>{let pending=Buffer.alloc(0),c={multi:null,watch:new Map()};socket.on('data',chunk=>{pending=Buffer.concat([pending,chunk]);while(pending.length){let p;try{p=parse(pending)}catch(e){if(e===0)break;socket.end(err('ERR Protocol error'));return}pending=pending.subarray(p[1]);try{socket.write(execute(p[0],c))}catch(e){socket.write(err('ERR internal error'));console.error(e)}}})});
server.listen(port,'127.0.0.1');process.on('SIGTERM',()=>{try{save()}finally{server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),500).unref()}});
