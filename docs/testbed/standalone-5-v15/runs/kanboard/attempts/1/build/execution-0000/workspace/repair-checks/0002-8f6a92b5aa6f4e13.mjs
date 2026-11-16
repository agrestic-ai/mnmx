import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import net from 'node:net';import {once} from 'node:events';
class Mismatch extends Error {}
let outcome;
try {
const d=await mkdtemp(join(tmpdir(),'kb-review-'));try {
const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const port=s.address().port;await new Promise(r=>s.close(r));const url='http://127.0.0.1:'+port;
const entry=resolve(process.argv[2],'index.mjs');
try { await (await import('node:fs/promises')).access(entry); } catch (error) { if(error.code==='ENOENT') throw new Mismatch('Missing index.mjs'); throw error; }
const c=spawn(process.execPath,[entry,'--port',String(port),'--data',d],{cwd:d,stdio:'ignore'});
try {for(let j=0;j<50;j++){try{await fetch(url,{signal:AbortSignal.timeout(300)});break}catch(e){if(j===49)throw e;await new Promise(r=>setTimeout(r,100));}}
let id=0;const rpc=async(method,params={},auth='Basic')=>await (await fetch(url+'/jsonrpc.php',{method:'POST',headers:{authorization:auth+' '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),signal:AbortSignal.timeout(3000)})).json();
const p=(await rpc('createProject',{name:'Transport fixture'})).result;
const control=(await rpc('createTask',{project_id:p,title:'Before 🧩 after'})).result;
const normal=await rpc('getTask',{task_id:control});
if (!(Number(p)>0 && Number(control)>0 && normal.result?.title==='Before 🧩 after')) throw new Mismatch('Ordinary create/read control failed: '+JSON.stringify({p,control,normal}));
const title='Before 🧩 after';
const payload=Buffer.from(JSON.stringify({jsonrpc:'2.0',id:42,method:'createTask',params:{project_id:p,title}}));
const split=payload.indexOf(Buffer.from('🧩'))+1;
const {request}=await import('node:http');
const created=await new Promise((res,rej)=>{
 const req=request(url+'/jsonrpc.php',{method:'POST',headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json','content-length':payload.length}},response=>{let data='';response.setEncoding('utf8');response.on('data',x=>data+=x);response.on('end',()=>{try{res(JSON.parse(data))}catch(e){rej(e)}});response.on('error',rej);});
 req.on('error',rej);req.setTimeout(3000,()=>req.destroy(new Error('timeout')));req.write(payload.subarray(0,split));setTimeout(()=>req.end(payload.subarray(split)),150);
});
const read=await rpc('getTask',{task_id:created.result});
outcome={status:Number(created.result)>0&&created.id===42&&read.result?.title===title?'pass':'fail',detail:JSON.stringify({expected:title,created,observed:read.result?.title,readError:read.error})};
}finally{if(c.exitCode===null&&c.signalCode===null){const ended=once(c,'exit');c.kill();const timer=setTimeout(()=>c.kill('SIGKILL'),2000);await ended;clearTimeout(timer);}}
}finally{await rm(d,{recursive:true,force:true});}

}catch(error){outcome={status:error instanceof Mismatch?'fail':'infrastructure',detail:String(error)};}
console.log(JSON.stringify(outcome));
