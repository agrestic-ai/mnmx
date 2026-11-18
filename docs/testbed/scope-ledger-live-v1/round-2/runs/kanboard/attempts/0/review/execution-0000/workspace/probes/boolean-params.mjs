import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {once} from 'node:events';
import net from 'node:net';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {access} from 'node:fs/promises';
let stage='setup', verdict;
let child, stop, temp, stderr='', exit;
try {
const entry=join(resolve(process.argv[2]),'index.mjs');
try {await access(entry)} catch(e) {if(e.code==='ENOENT') throw Object.assign(new Error('Missing index.mjs'),{missing:true});throw e;}
temp=await mkdtemp(join(tmpdir(),'k-review-'));
const socket=net.createServer().listen(0,'127.0.0.1');await once(socket,'listening');const port=socket.address().port;await new Promise(r=>socket.close(r));
child=spawn(process.execPath,[entry,'--port',port,'--data',join(temp,'data')],{cwd:temp,stdio:['ignore','ignore','pipe']});
child.stderr.on('data',d=>{stderr=(stderr+d).slice(-3000)});
stop=new Promise(r=>child.once('close',(code,signal)=>{exit={code,signal};r()}));
let spawnError;
child.on('error',e=>{spawnError=e});
const q=async body=>{const res=await fetch('http://127.0.0.1:'+port+'/jsonrpc.php',{method:'POST',headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(2000)});return [res.status,await res.text()]};
const call=(method,params,id='review')=>({jsonrpc:'2.0',method,params,id});
stage='positive control';
let control;
for(let i=0;i<30;i++){
  if(spawnError)throw spawnError;
  if(exit)throw new Error('Server exited before control');
  try {control=await q(call('getAllProjects',{},'control'));break}
  catch(e){if(i===29)throw e;await new Promise(r=>setTimeout(r,100))}
}
const good=JSON.parse(control[1]);
if(good.id!=='control'||!Array.isArray(good.result))throw new Error('Named read positive control failed: '+JSON.stringify(control));
stage='boolean params';
try {
 const response=await q(call('getAllProjects',true,'invalid'));
 let envelope;
 try{envelope=JSON.parse(response[1])}catch(e){if(!(e instanceof SyntaxError))throw e}
 verdict={status:envelope?.jsonrpc==='2.0'&&envelope.error&&typeof envelope.error==='object'&&!Object.hasOwn(envelope,'result')?'pass':'fail',detail:JSON.stringify({stage,control,response})};
} catch(e) {
 await Promise.race([stop,new Promise(r=>setTimeout(r,100))]);
 if(exit?.signal||!['UND_ERR_SOCKET','ECONNRESET','EPIPE'].includes(e.cause?.code)&&!(exit&&exit.code!==null))throw e;
 verdict={status:'fail',detail:JSON.stringify({stage,exit,stderr,error:String(e),cause:e.cause?.code})};
}
} catch(e) {
 verdict={status:e.missing?'fail':'infrastructure',detail:JSON.stringify({stage,exit,stderr,error:String(e),cause:e.cause?.code})};
} finally {
 if(child&&!exit){
  child.kill('SIGTERM');
  const kill=setTimeout(()=>child.kill('SIGKILL'),2000);
  try{await stop}finally{clearTimeout(kill)}
 }
 if(temp)await rm(temp,{recursive:true,force:true});
}
console.log(JSON.stringify(verdict));
