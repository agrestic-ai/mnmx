import net from 'node:net';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const host='127.0.0.1';
class Client {
 constructor(socket){this.socket=socket;this.buffer=Buffer.alloc(0);this.closed=false;socket.on('data',b=>{this.buffer=Buffer.concat([this.buffer,b]);});socket.on('close',()=>{this.closed=true;});socket.on('error',e=>{this.error=e;});}
 static async open(port){const s=net.createConnection({host,port});await new Promise((res,rej)=>{const timer=setTimeout(()=>{s.destroy();rej(Error('connect timeout'));},1500);s.once('connect',()=>{clearTimeout(timer);res();});s.once('error',e=>{clearTimeout(timer);rej(e);});});return new Client(s);}
 write(data){this.socket.write(data);}
 async wait(test){const end=Date.now()+2500;while(!test()){if(this.error)throw this.error;if(this.closed)throw Error('Unexpected connection close');if(Date.now()>end)throw Error('response timeout; buffered='+this.buffer.toString('hex'));await pause(5);}}
 async line(){await this.wait(()=>this.buffer.indexOf('\r\n')>=0);const i=this.buffer.indexOf('\r\n');const s=this.buffer.subarray(0,i).toString('ascii');this.buffer=this.buffer.subarray(i+2);return s;}
 async bytes(n){await this.wait(()=>this.buffer.length>=n);const b=this.buffer.subarray(0,n);this.buffer=this.buffer.subarray(n);return b;}
 async command(s){this.write(s+'\r\n');return this.line();}
 async store(op,key,value,flags=0,ttl=0,token=null){const data=Buffer.isBuffer(value)?value:Buffer.from(value);this.write(Buffer.concat([Buffer.from(`${op} ${key} ${flags} ${ttl} ${data.length}${token!==null?' '+token:''}\r\n`),data,Buffer.from('\r\n')]));return this.line();}
 async readValues(){const values=[];for(;;){const line=await this.line();if(line==='END')return values;const m=/^VALUE ([!-~]+) (\d+) (\d+)(?: (\d+))?$/.exec(line);assert.ok(m,'Expected VALUE or END, got '+line);const data=await this.bytes(Number(m[3]));assert.equal((await this.bytes(2)).toString(),'\r\n');values.push({key:m[1],flags:Number(m[2]),data,token:m[4]});}}
 async get(keys,gets=false){this.write(`${gets?'gets':'get'} ${Array.isArray(keys)?keys.join(' '):keys}\r\n`);return this.readValues();}
 close(){this.socket.destroy();}
}
const equalValue=(rows,key,data,flags)=>{assert.equal(rows.length,1);assert.equal(rows[0].key,key);assert.deepEqual(rows[0].data,Buffer.isBuffer(data)?data:Buffer.from(data));if(flags!==undefined)assert.equal(rows[0].flags,flags);};
export const cases=[
 ['storage','Store and retrieve an empty item with preserved flags.'],
 ['storage','Round-trip binary value bytes including CRLF and NUL.'],
 ['storage','Overwrite a key and replace its flags and value.'],
 ['conditional','Add only absent keys; a rejected add preserves prior content.'],
 ['conditional','Replace only present keys; a missing replace does not create an item.'],
 ['concatenation','Append and prepend byte payloads while retaining existing flags.'],
 ['retrieval','Retrieve multiple keys in requested order while skipping missing keys.'],
 ['retrieval','Gets tokens remain stable for reads and change after successful mutation.'],
 ['deletion','Delete present and missing keys and observe subsequent absence.'],
 ['counters','Apply exact unsigned 64-bit increments and floor decrements.'],
 ['counters','Counter operations on missing and nonnumeric values leave state intact.'],
 ['cas','Compare-and-swap succeeds for current token and rejects stale and absent items.'],
 ['expiration','Relative expiration becomes absence and permits add after expiration.'],
 ['expiration','Distinguish never-expire, past absolute expiry, and future absolute expiry.'],
 ['flush','Immediate flush invalidates existing items and permits subsequent storage.'],
 ['framing','Suppress valid noreply responses without corrupting pipelined replies.'],
 ['framing','Handle fragmented headers and binary payloads followed by pipelined commands.'],
 ['concurrency','Concurrent clients increment a shared counter without lost updates.'],
 ['cas','Concurrent clients with one token admit exactly one compare-and-swap.'],
 ['errors','Unknown command recovery and quit affect only the current connection.']
];
async function scenario(i,c,port,held){
 const key=(held?'h':'v')+String(i)+'_'+(held?'other':'item');
 const value=held?'different payload':'sample';
 switch(i){
 case 0:assert.equal(await c.store('set',key,'',held?0xffffffff:19),'STORED');equalValue(await c.get(key),key,'',held?0xffffffff:19);break;
 case 1:{const b=held?Buffer.from([255,0,13,10,120,13,10,128]):Buffer.from([0,65,13,10,255,0]);assert.equal(await c.store('set',key,b,7),'STORED');equalValue(await c.get(key),key,b,7);break;}
 case 2:await c.store('set',key,value,3);assert.equal(await c.store('set',key,held?'x':'longer replacement',45),'STORED');equalValue(await c.get(key),key,held?'x':'longer replacement',45);break;
 case 3:assert.equal(await c.store('add',key,value,9),'STORED');assert.equal(await c.store('add',key,'rejected',31),'NOT_STORED');equalValue(await c.get(key),key,value,9);break;
 case 4:assert.equal(await c.store('replace',key,value),'NOT_STORED');assert.deepEqual(await c.get(key),[]);await c.store('set',key,'first');assert.equal(await c.store('replace',key,value,28),'STORED');equalValue(await c.get(key),key,value,28);break;
 case 5:{const center=Buffer.from(held?[0,255]:[65,13,10]),left=Buffer.from(held?[13,10,88]:[0,66]),right=Buffer.from(held?[89,0]:[255,67]);assert.equal(await c.store('append',key,'a'),'NOT_STORED');assert.equal(await c.store('prepend',key,'b'),'NOT_STORED');await c.store('set',key,center,91);assert.equal(await c.store('append',key,right,1),'STORED');assert.equal(await c.store('prepend',key,left,2),'STORED');equalValue(await c.get(key),key,Buffer.concat([left,center,right]),91);break;}
 case 6:{const a=key+'a',b=key+'b';await c.store('set',a,'alpha',2);await c.store('set',b,'beta',8);const order=held?[a,key+'none',b]:[b,key+'none',a];const r=await c.get(order);assert.deepEqual(r.map(x=>x.key),order.filter(x=>x!==key+'none'));assert.deepEqual(r.map(x=>x.data.toString()),held?['alpha','beta']:['beta','alpha']);break;}
 case 7:{await c.store('set',key,value);const a=(await c.get(key,true))[0].token,b=(await c.get(key,true))[0].token;assert.match(a,/^[1-9][0-9]*$/);assert.equal(a,b);await c.store(held?'append':'set',key,'new');assert.notEqual((await c.get(key,true))[0].token,a);break;}
 case 8:await c.store('set',key,value);assert.equal(await c.command('delete '+key),'DELETED');assert.deepEqual(await c.get(key),[]);assert.equal(await c.command('delete '+key),'NOT_FOUND');break;
 case 9:{const initial=held?'9007199254740993':'18446744073709551614',delta=held?'10':'3',expected=held?'9007199254741003':'1';await c.store('set',key,initial,15);assert.equal(await c.command(`incr ${key} ${delta}`),expected);assert.equal((await c.get(key))[0].flags,15);assert.equal(await c.command(`decr ${key} 18446744073709551615`),'0');assert.equal(await c.command(`incr ${key} 0`),'0');break;}
 case 10:assert.equal(await c.command('incr '+key+' 1'),'NOT_FOUND');await c.store('set',key,held?'5x':'abc',4);assert.equal(await c.command((held?'decr ':'incr ')+key+' 1'),'CLIENT_ERROR cannot increment or decrement non-numeric value');equalValue(await c.get(key),key,held?'5x':'abc',4);break;
 case 11:{await c.store('set',key,'old');const token=(await c.get(key,true))[0].token;assert.equal(await c.store('cas',key,'first',6,0,token),'STORED');assert.equal(await c.store('cas',key,'stale',9,0,token),'EXISTS');equalValue(await c.get(key),key,'first',6);assert.equal(await c.store('cas',key+'missing','no',0,0,token),'NOT_FOUND');const fresh=(await c.get(key,true))[0].token;assert.equal(await c.store('cas',key,'second',8,0,fresh),'STORED');equalValue(await c.get(key),key,'second',8);break;}
 case 12:{await c.store('set',key,value,5,2);equalValue(await c.get(key),key,value,5);if(held)assert.equal(await c.store('append',key,'!',99,0),'STORED');const deadline=Date.now()+4200;let rows;do{await pause(150);rows=await c.get(key);}while(rows.length&&Date.now()<deadline);assert.deepEqual(rows,[],'relative expiry should be absent within 4.2s');assert.equal(await c.store('add',key,'renewed'),'STORED');equalValue(await c.get(key),key,'renewed');break;}
 case 13:{await c.store('set',key+'past',value,0,held?1100000000:1000000000);assert.deepEqual(await c.get(key+'past'),[]);await c.store('set',key+'future',value,0,Math.floor(Date.now()/1000)+120);await c.store('set',key+'zero',value,0,0);equalValue(await c.get(key+'future'),key+'future',value);equalValue(await c.get(key+'zero'),key+'zero',value);break;}
 case 14:await c.store('set',key+'a','one');await c.store('set',key+'b','two');assert.equal(await c.command('flush_all'),'OK');assert.deepEqual(await c.get([key+'a',key+'b']),[]);await c.store('set',key+'new',value);equalValue(await c.get(key+'new'),key+'new',value);break;
 case 15:{const data=held?'123':'9';c.write(`set ${key} 4 0 ${data.length} noreply\r\n${data}\r\nincr ${key} 1 noreply\r\nget ${key}\r\n`);const rows=await c.readValues();assert.equal(rows.length,1);assert.equal(BigInt(rows[0].data.toString().trim()),BigInt(data)+1n);c.write(`delete ${key} noreply\r\nget ${key}\r\n`);assert.deepEqual(await c.readValues(),[]);break;}
 case 16:{const body=held?Buffer.from([0,13,10,255,7]):Buffer.from([65,13,10,0]);const packet=Buffer.concat([Buffer.from(`set ${key} 8 0 ${body.length}\r\n`),body,Buffer.from(`\r\nget ${key}\r\n`)]);const cuts=held?[1,2,5,11,packet.length-3]:[3,9,packet.length-8,packet.length-1];let start=0;for(const end of cuts){c.write(packet.subarray(start,end));start=end;await pause(8);}c.write(packet.subarray(start));assert.equal(await c.line(),'STORED');equalValue(await c.readValues(),key,body,8);break;}
 case 17:{await c.store('set',key,'0');const clients=await Promise.all(Array.from({length:held?5:4},()=>Client.open(port)));try{await Promise.all(clients.map(async x=>{for(let k=0;k<(held?9:10);k++)assert.match(await x.command(`incr ${key} 1`),/^\d+$/);}));assert.equal(BigInt((await c.get(key))[0].data.toString().trim()),BigInt(clients.length*(held?9:10)));}finally{clients.forEach(x=>x.close());}break;}
 case 18:{await c.store('set',key,'old');const token=(await c.get(key,true))[0].token;const clients=await Promise.all([Client.open(port),Client.open(port)]);try{const r=await Promise.all(clients.map((x,j)=>x.store('cas',key,held?'alternate'+j:'winner'+j,0,0,token)));assert.deepEqual(r.sort(),['EXISTS','STORED']);const data=(await c.get(key))[0].data.toString();assert.ok((held?['alternate0','alternate1']:['winner0','winner1']).includes(data));}finally{clients.forEach(x=>x.close());}break;}
 case 19:{assert.equal(await c.command(held?'not_a_command':'unrecognized'),'ERROR');await c.store('set',key,value);equalValue(await c.get(key),key,value);const other=await Client.open(port);try{other.write('quit\r\n');const end=Date.now()+1500;while(!other.closed&&Date.now()<end)await pause(10);assert.ok(other.closed,'quit closes connection');assert.equal(other.buffer.length,0);equalValue(await c.get(key),key,value);}finally{other.close();}break;}
 }
}
export async function run(candidate,split){
 const registered=JSON.parse(readFileSync(new URL(split+'-cases.json',import.meta.url)));
 const rows=[];let port;
 try{const preflight=net.createServer();await new Promise((res,rej)=>{preflight.once('error',rej);preflight.listen(0,host,()=>{port=preflight.address().port;res();});});await new Promise(r=>preflight.close(r));}catch(e){return registered.map(c=>({...c,status:'infrastructure',detail:'Local TCP preflight failed: '+e.message}));}
 candidate=resolve(candidate);if(!existsSync(join(candidate,'index.mjs')))return registered.map(c=>({...c,status:'fail',detail:'Candidate lacks required root index.mjs'}));
 let logs='',spawnError;const child=spawn(process.execPath,[join(candidate,'index.mjs'),'--host',host,'--port',String(port)],{cwd:candidate,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});child.on('error',e=>{spawnError=e;});for(const s of [child.stdout,child.stderr])s.on('data',b=>{if(logs.length<32000)logs+=b.toString();});
 const sockets=[];try{
  let ready=false;const end=Date.now()+5000;while(Date.now()<end&&!spawnError&&child.exitCode===null){try{const c=await Client.open(port);c.close();ready=true;break;}catch{await pause(35);}}
  if(!ready)return registered.map(c=>({...c,status:spawnError?'infrastructure':'fail',detail:'Candidate server did not become ready: '+(spawnError?.message??logs)}));
  for(let i=0;i<registered.length;i++){const spec=registered[i];let client;try{client=await Client.open(port);sockets.push(client);await scenario(i,client,port,split==='heldout');rows.push({id:spec.id,goalId:spec.goalId,entryId:spec.entryId,status:'pass',detail:spec.expected});}catch(e){rows.push({id:spec.id,goalId:spec.goalId,entryId:spec.entryId,status:'fail',detail:e.stack??String(e)});}finally{client?.close();}}
  return rows;
 }finally{sockets.forEach(c=>c.close());try{if(process.platform!=='win32')process.kill(-child.pid,'SIGTERM');else child.kill('SIGTERM');}catch{}await new Promise(r=>{if(child.exitCode!==null)return r();const t=setTimeout(()=>{try{if(process.platform!=='win32')process.kill(-child.pid,'SIGKILL');else child.kill('SIGKILL');}catch{}r();},1500);child.once('exit',()=>{clearTimeout(t);r();});});if(logs)console.error('Candidate process output:\n'+logs);}
}
