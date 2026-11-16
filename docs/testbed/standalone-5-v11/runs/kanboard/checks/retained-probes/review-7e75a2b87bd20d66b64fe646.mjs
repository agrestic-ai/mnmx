import {spawn} from 'node:child_process';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

let dir, server, stopped;
let status='infrastructure', detail;
try {
  const entry=resolve(process.argv[2],'index.mjs');
  try { await access(entry); } catch (error) {
    if (error.code==='ENOENT') status='fail';
    throw error;
  }
  const socket=createServer();
  const port=await new Promise((resolve,reject)=>{
    socket.once('error',reject);
    socket.listen(0,'127.0.0.1',()=>{
      const port=socket.address().port;
      socket.close(error=>error?reject(error):resolve(port));
    });
  });
  dir=await mkdtemp(join(tmpdir(),'kb-rpc-review-'));
  server=spawn(process.execPath,[entry,'--port',String(port),'--data',dir],{cwd:dir,stdio:['ignore','ignore','inherit']});
  let exited=false;
  stopped=new Promise(resolve=>{
    server.once('exit',()=>{exited=true;resolve();});
    server.once('error',error=>{console.error(error);exited=true;resolve();});
  });
  const base='http://127.0.0.1:'+port;
  for (let i=0;;i++) {
    try { await (await fetch(base,{signal:AbortSignal.timeout(500)})).text(); break; }
    catch (error) { if (exited || i===49) throw error; await delay(100); }
  }
  let id=0;
  async function rpc(method,params,jsonrpc='2.0') {
    const response=await fetch(base+'/jsonrpc.php',{
      method:'POST',
      headers:{Authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'Content-Type':'application/json'},
      body:JSON.stringify({jsonrpc,id:++id,method,params}),
      signal:AbortSignal.timeout(3000),
    });
    const body=await response.text();
    try {return JSON.parse(body);} catch {
      status='fail';
      throw Error('Expected JSON-RPC body, got HTTP '+response.status+' '+body.slice(0,300));
    }
  }
  const project=await rpc('createProject',{name:'Request validation',description:''});
  const project_id=project?.result;
  if (!Number.isInteger(project_id) || project_id<1) {
    status='fail'; throw Error('Project fixture failed '+JSON.stringify(project));
  }
  const positive=await rpc('createTask',{project_id,title:'Valid request'});
  const rejected=await rpc('createTask',{project_id,title:'Wrong protocol version'},'1.0');
  const listed=await rpc('getAllTasks',{project_id,status_id:1});
  const tasks=Array.isArray(listed?.result)?listed.result.map(t=>({id:t.id,title:t.title})):listed;
  const valid=positive?.id===2 && Number.isInteger(positive.result) && positive.result>0;
  const unchanged=Array.isArray(tasks) && tasks.length===1 &&
    Number(tasks[0].id)===positive?.result && tasks[0].title==='Valid request';
  status=valid && rejected?.jsonrpc==='2.0' && rejected.error &&
    !Object.hasOwn(rejected,'result') && unchanged ? 'pass':'fail';
  detail=JSON.stringify({positive,rejected,tasks});
} catch (error) {
  detail=error.message;
} finally {
  if (server) {
    server.kill('SIGTERM');
    let timer=setTimeout(()=>server.kill('SIGKILL'),2000);
    await stopped;
    clearTimeout(timer);
  }
  if (dir) await rm(dir,{recursive:true,force:true});
}
console.log(JSON.stringify({status,detail}));
