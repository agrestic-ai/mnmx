import {spawn} from 'node:child_process';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import net from 'node:net';
const mode='wrong-version';
const result=(status,detail)=>({status,detail});
let root,child,ended,exit,stderr='',stage='entrypoint',healthy=false,out;
try {
 const entry=resolve(process.argv[2],'index.mjs');
 try {await access(entry)} catch(e){if(e.code==='ENOENT')out=result('fail','Missing public index.mjs');else throw e}
 if(!out){
 stage='allocate loopback'; const socket=net.createServer();
 await new Promise((yes,no)=>socket.once('error',no).listen(0,'127.0.0.1',yes));
 const port=socket.address().port;
 await new Promise((yes,no)=>socket.close(e=>e?no(e):yes()));
 root=await mkdtemp(join(tmpdir(),'kanboard-probe-'));
 child=spawn(process.execPath,[entry,'--port',String(port),'--data',root],{cwd:root,stdio:['ignore','ignore','pipe']});
 ended=new Promise(yes=>{child.once('error',e=>{exit={spawn:e.code};yes()});child.once('close',(code,signal)=>{exit={code,signal};yes()})});
 child.stderr.on('data',d=>{stderr=(stderr+String(d)).slice(-2000)});
 const base='http://127.0.0.1:'+port;
 stage='startup';for(let i=0;;i++){try{await fetch(base,{signal:AbortSignal.timeout(300)});break}catch(e){if(exit||i>=39)throw e;await new Promise(r=>setTimeout(r,100))}}
 const rpc=async (method,params,id,scheme='Basic',version='2.0')=>{
 const r=await fetch(base+'/jsonrpc.php',{method:'POST',headers:{'Content-Type':'application/json',Authorization:scheme+' '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},body:JSON.stringify({jsonrpc:version,id,method,params}),signal:AbortSignal.timeout(3000)});
 const body=await r.text();let j;try{j=JSON.parse(body)}catch{j={nonJSON:body.slice(0,240)}}return j;
 };
 stage='positive control create and list';
 const created=await rpc('createProject',{name:'Review fixture',description:'kept'},'create');
 const control=await rpc('getAllProjects',{},'before');
 const matches=j=>Array.isArray(j.result)&&j.result.length===1&&String(j.result[0].id)===String(created.result)&&j.result[0].name==='Review fixture'&&j.result[0].description==='kept';
 if(created.id!=='create'||!Number.isInteger(created.result)||created.result<=0||control.id!=='before'||!matches(control)){
 out=result('fail','Positive control failed: '+JSON.stringify({created,control}));
 }else{
 healthy=true; stage=mode;
 const reply=mode==='basic-case'?await rpc('getAllProjects',{},'test','basic'):
 mode==='wrong-version'?await rpc('createProject',{name:'Wrong version fixture',description:'unexpected'},'test','Basic','1.0'):
 await rpc('createProject',{description:'Missing name fixture'},'test');
 stage=mode+' state verification'; const after=await rpc('getAllProjects',{},'after');
 const ok=mode==='basic-case'?reply.id==='test'&&matches(reply):
 reply.jsonrpc==='2.0'&&reply.error&&typeof reply.error==='object'&&!Object.hasOwn(reply,'result');
 out=result(ok&&after.id==='after'&&matches(after)?'pass':'fail',
 JSON.stringify({scenario:mode,response:reply.error??reply.result??reply, responseId:reply.id,projects:Array.isArray(after.result)?after.result.map(p=>({id:p.id,name:p.name,description:p.description})):after}));
 }
 }
}catch(e){
 if(healthy&&child&&!exit){let timer;await Promise.race([ended,new Promise(r=>{timer=setTimeout(r,175)})]);clearTimeout(timer)}
 const network=e.cause?.code;const resource=/EADDRINUSE|EACCES|EPERM|EMFILE|ENFILE|EAGAIN|ENOMEM/.test((network??'')+' '+stderr);
 const recognized=['ECONNRESET','UND_ERR_SOCKET','EPIPE'].includes(network);
 const product=healthy&&!resource&&!exit?.signal&&!exit?.spawn&&(recognized||(typeof exit?.code==='number'&&['ECONNREFUSED','ECONNRESET','UND_ERR_SOCKET','EPIPE'].includes(network)));
 out=result(product?'fail':'infrastructure',JSON.stringify({stage,exit,stderr,error:String(e),network}));
}finally{
 if(child&&!exit){child.kill('SIGTERM');const kill=setTimeout(()=>child.kill('SIGKILL'),2000);await ended;clearTimeout(kill)}
 if(root)try{await rm(root,{recursive:true,force:true})}catch(e){out=result('infrastructure','Cleanup failed: '+String(e))}
}
console.log(JSON.stringify(out));
