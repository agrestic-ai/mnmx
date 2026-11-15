import {spawn} from 'node:child_process';
import {mkdtemp,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import net from 'node:net';
import {once} from 'node:events';
const report=(status,detail)=>console.log(JSON.stringify({status,detail:typeof detail==='string'?detail:JSON.stringify(detail)}));
const entry=resolve(process.argv[2],'index.mjs');
try { await access(entry); } catch (e) { report(e.code==='ENOENT'?'fail':'infrastructure',e.message); process.exit(0); }
const temp=await mkdtemp(join(tmpdir(),'kb-review-'));
const socket=net.createServer().listen(0,'127.0.0.1'); try { await once(socket,'listening'); } catch (e) {
  await rm(temp,{recursive:true,force:true});
  report('infrastructure',e.message);
  process.exit(0);
}
const {port}=socket.address(); await new Promise(r=>socket.close(r));
const child=spawn(process.execPath,[entry,'--port',String(port),'--data',temp],{cwd:temp,stdio:'ignore'});
const done=once(child,'exit');
const base='http://127.0.0.1:'+port;
let id=0;
async function rpc(method,params){const res=await fetch(base+'/jsonrpc.php',{method:'POST',headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),signal:AbortSignal.timeout(2000)});return res.json()}
try {
for(let i=0;;i++){try{await (await fetch(base,{signal:AbortSignal.timeout(1000)})).text();break}catch(e){if(i>50)throw e;await new Promise(r=>setTimeout(r,100))}}
const project=await rpc('createProject',{name:'Release',description:'Control'});
const project_id=project.result;
const control=await rpc('addColumn',{project_id,title:'Triage',task_limit:2});
const rejected=await rpc('addColumn',{project_id,description:'Missing title'});
const list=(await rpc('getColumns',{project_id})).result;
const titles=Array.isArray(list)?list.map(c=>c.title ?? null):list;
report(Number(project_id)>0 && Number(control.result)>0 && rejected.error && JSON.stringify(titles)==='["Backlog","Ready","Work in progress","Done","Triage"]'?'pass':'fail',{project,control,rejected,titles});
}catch(e){report('infrastructure',e.message);}finally{const timer=setTimeout(()=>child.kill('SIGKILL'),2500);child.kill('SIGTERM');await done;clearTimeout(timer);await rm(temp,{recursive:true,force:true});}
