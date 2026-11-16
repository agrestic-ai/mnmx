import {spawn} from 'node:child_process';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

let stage='locate adapter', child, stopped, exit, stderr='', healthy=false, dir, output;
const result=(status,detail)=>({status,detail:JSON.stringify({stage,...detail,exit:exit??null,stderr})});
try {
  const entry=resolve(process.argv[2],'index.mjs');
  await access(entry);
  stage='allocate loopback port';
  const reservation=createServer();
  const port=await new Promise((resolve,reject)=>{
    reservation.once('error',reject);
    reservation.listen(0,'127.0.0.1',()=>resolve(reservation.address().port));
  });
  await new Promise(resolve=>reservation.close(resolve));
  dir=await mkdtemp(join(tmpdir(),'kanboard-description-'));
  stage='start adapter';
  child=spawn(process.execPath,[entry,'--port',String(port),'--data',dir],{stdio:['ignore','ignore','pipe']});
  child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-3000)});
  stopped=new Promise(resolve=>{
    child.once('error',error=>{exit={spawnError:error.code};resolve()});
    child.once('exit',(code,signal)=>{exit={code,signal};resolve()});
  });
  const origin='http://127.0.0.1:'+port;
  for(let i=0;i<60;i++){
    if(exit)throw Error('Adapter stopped during startup');
    try{await fetch(origin,{signal:AbortSignal.timeout(500)});break}
    catch(error){if(i===59)throw error;await delay(100)}
  }
  let id=0;
  async function call(method,params){
    const response=await fetch(origin+'/jsonrpc.php',{
      method:'POST',signal:AbortSignal.timeout(5000),
      headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params})
    });
    const body=await response.text();
    let envelope;
    try{envelope=JSON.parse(body)}catch{}
    return {http:response.status,envelope,...(!envelope&&{body:body.slice(0,300)})};
  }
  stage='small task positive control';
  const project=await call('createProject',{name:'Description roundtrip'});
  const project_id=project.envelope?.result;
  const small=await call('createTask',{project_id,title:'Control',description:'Small control'});
  const control=await call('getTask',{task_id:small.envelope?.result});
  healthy=Number.isInteger(project_id)&&project_id>0&&Number.isInteger(small.envelope?.result)&&small.envelope.result>0&&control.envelope?.result?.description==='Small control';
  if(!healthy) output=result('fail',{project,small,control});
  else {
    stage='createTask with a 1000100-byte description';
    const description='0123456789'.repeat(100010);
    const created=await call('createTask',{project_id,title:'Large description',description});
    if(!Number.isInteger(created.envelope?.result)||created.envelope.result<=0)output=result('fail',{created});
    else {
      stage='read back the large task';
      const read=await call('getTask',{task_id:created.envelope.result});
      const actual=read.envelope?.result?.description;
      output=result(actual===description?'pass':'fail',{expectedBytes:description.length,actualBytes:typeof actual==='string'?Buffer.byteLength(actual):null,taskId:created.envelope.result,http:read.http});
    }
  }
}catch(error){
  if(child)await delay(100);
  const code=error.cause?.code??error.code;
  const disconnected=['UND_ERR_SOCKET','ECONNRESET','EPIPE'].includes(code);
  const missing=stage==='locate adapter'&&code==='ENOENT';
  const crashed=exit&&typeof exit.code==='number'&&!exit.signal;
  const failure=missing||(healthy&&!exit?.signal&&!exit?.spawnError&&(disconnected||(crashed&&code==='ECONNREFUSED')));
  output=result(failure?'fail':'infrastructure',{error:String(error),code,cause:String(error.cause)});
}finally{
  if(child&&!exit){
    child.kill('SIGTERM');
    const timer=setTimeout(()=>child.kill('SIGKILL'),2000);
    await stopped;
    clearTimeout(timer);
  }
  if(dir)await rm(dir,{recursive:true,force:true});
}
console.log(JSON.stringify(output));
