import {spawn} from 'node:child_process';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import net from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';

let child, exited, directory, exit, stderr='', stage='setup', ready=false, outcome;
const evidence={};
try {
  const entry=resolve(process.argv[2],'index.mjs');
  try { await access(entry); } catch(error) {
    if(error.code==='ENOENT') outcome={status:'fail',detail:'Missing target index.mjs'};
    throw error;
  }
  const socket=net.createServer();
  socket.listen(0,'127.0.0.1');
  await once(socket,'listening');
  const port=socket.address().port;
  await new Promise((resolve,reject)=>socket.close(error=>error?reject(error):resolve()));
  directory=await mkdtemp(join(tmpdir(),'kb-swimlane-'));
  child=spawn(process.execPath,[entry,'--port',String(port),'--data',directory],{cwd:directory,stdio:['ignore','ignore','pipe']});
  exited=new Promise(resolve=>{
    child.once('exit',(code,signal)=>{exit={code,signal};resolve();});
    child.once('error',error=>{exit={error:error.code};resolve();});
  });
  child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-3000);});
  let id=0;
  async function rpc(method,params={}) {
    const response=await fetch('http://127.0.0.1:'+port+'/jsonrpc.php',{
      method:'POST',headers:{Authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'Content-Type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',method,params,id:++id}),signal:AbortSignal.timeout(1500)
    });
    const body=await response.text();
    try { return JSON.parse(body); } catch { return {http:response.status,body}; }
  }
  stage='readiness';
  for(let attempt=0;attempt<60;attempt++){
    try { if(Array.isArray((await rpc('getAllProjects')).result)) {ready=true;break;} }
    catch(error){ if(error.cause?.code!=='ECONNREFUSED') throw error; }
    if(exit) break;
    await delay(100);
  }
  if(!ready) throw Error('No successful readiness response');
  stage='positive control';
  const project_id=(await rpc('createProject',{name:'Move parameter review'})).result;
  const columns=(await rpc('getColumns',{project_id})).result;
  const task_id=(await rpc('createTask',{project_id,title:'Move control'})).result;
  evidence.initial=(await rpc('getTask',{task_id})).result;
  if(!columns?.[2] || !evidence.initial?.swimlane_id) throw Error('Missing fixture columns or swimlane');
  const position=1;
  evidence.control=await rpc('moveTaskPosition',{project_id,task_id,column_id:columns[1].id,position,swimlane_id:evidence.initial.swimlane_id});
  const before=(await rpc('getTask',{task_id})).result;
  if(evidence.control.result!==true || Number(before?.column_id)!==Number(columns[1].id) || Number(before.position)!==1) throw Error('Valid move did not establish control');
  evidence.before=[before.column_id,before.position,before.swimlane_id];
  stage='moveTaskPosition without swimlane_id';
  evidence.params={project_id,task_id,column_id:columns[2].id,position};
  evidence.response=await rpc('moveTaskPosition',evidence.params);
  stage='read task after omitted swimlane_id';
  const after=(await rpc('getTask',{task_id})).result;
  evidence.after=[after?.column_id,after?.position,after?.swimlane_id];
  outcome={status:evidence.response?.error && after && evidence.before.every((v,i)=>Number(v)===Number(evidence.after[i]))?'pass':'fail',detail:JSON.stringify({...evidence,stage,exit:exit??null,stderr})};
} catch(error) {
  if(ready && (stage==='moveTaskPosition without swimlane_id'||stage==='read task after omitted swimlane_id') && error instanceof TypeError) await delay(200);
  const code=error.cause?.code;
  const controlled=stage==='moveTaskPosition without swimlane_id'||stage==='read task after omitted swimlane_id';
  const disconnect=['UND_ERR_SOCKET','ECONNRESET','EPIPE'].includes(code);
  const resourceError=['EPERM','EACCES','EMFILE','ENFILE','ENOBUFS','ENOMEM','EADDRINUSE','EADDRNOTAVAIL'].includes(code??error.code);
  const crash=Number.isInteger(exit?.code) && !exit?.signal && (code==='ECONNREFUSED'||disconnect);
  outcome??={status:controlled&&!resourceError&&!exit?.signal&&!exit?.error&&(crash||disconnect)?'fail':'infrastructure',detail:JSON.stringify({...evidence,stage,error:error.message,code,exit:exit??null,stderr})};
} finally {
  if(child&&!exit){
    child.kill('SIGTERM');
    const timer=setTimeout(()=>child.kill('SIGKILL'),3000);
    await exited;
    clearTimeout(timer);
  }
  if(directory) await rm(directory,{recursive:true,force:true});
}
console.log(JSON.stringify(outcome));
