import {spawn} from 'node:child_process';
import {mkdtemp,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createServer} from 'node:net';
import {once} from 'node:events';
const entry=resolve(process.argv[2],'index.mjs');
const scratch=await mkdtemp(join(tmpdir(),'kb-review-'));
let child, result;
try {
 await access(entry).catch(e=>{if(e.code==='ENOENT')throw new Error('MISSING_ENTRY');throw e});
 const socket=createServer();
 socket.listen(0,'127.0.0.1');
 await once(socket,'listening');
 const {port}=socket.address();
 await new Promise((ok,fail)=>socket.close(e=>e?fail(e):ok()));
 child=spawn(process.execPath,[entry,'--port',String(port),'--data',join(scratch,'data')],{cwd:scratch,stdio:['ignore','ignore','inherit']});
 const url='http://127.0.0.1:'+port;
 const deadline=Date.now()+8000;
 for(;;){
  try {await fetch(url,{signal:AbortSignal.timeout(500)});break;}
  catch(e){if(Date.now()>deadline||child.exitCode!==null)throw e;await new Promise(r=>setTimeout(r,80));}
 }
 let id=0;
 async function rpc(method,params){
  const response=await fetch(url+'/jsonrpc.php',{method:'POST',headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),signal:AbortSignal.timeout(2500)});
  const body=await response.text();
  try{return JSON.parse(body);}catch{return {http:response.status,body:body.slice(0,100)};}
 }
 const project_id=(await rpc('createProject',{name:'Column ordering review'})).result;
 const getOrder=async()=> (await rpc('getColumns',{project_id})).result?.map(c=>({id:Number(c.id),position:Number(c.position),title:c.title})).sort((a,b)=>a.position-b.position);
 const before=await getOrder();
 const column_id=before?.[3]?.id;
 const rejected=await rpc('changeColumnPosition',{project_id,column_id});
 const after=await getOrder();
 const control=await rpc('changeColumnPosition',{project_id,column_id,position:2});
 const reordered=await getOrder();
 const pass=before?.length===4&&Boolean(rejected.error)&&!Object.hasOwn(rejected,'result')&&JSON.stringify(after)===JSON.stringify(before)&&control.result===true&&reordered?.[1]?.id===column_id&&reordered.every((c,i)=>c.position===i+1);
 result={status:pass?'pass':'fail',detail:JSON.stringify({column_id,before,rejected,after,control,reordered})};
} catch(e){result={status:e.message==='MISSING_ENTRY'?'fail':'infrastructure',detail:String(e)};}
finally{
 if(child?.pid&&child.exitCode===null&&child.signalCode===null){
  const closed=once(child,'exit');
  const timer=setTimeout(()=>child.kill('SIGKILL'),2500);
  child.kill('SIGTERM');
  await closed;
  clearTimeout(timer);
 }
 await rm(scratch,{recursive:true,force:true});
}
console.log(JSON.stringify(result));
