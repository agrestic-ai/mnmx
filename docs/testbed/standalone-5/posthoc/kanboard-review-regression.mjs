// Post-run replay of the FINAL review's probe across all frozen versions.
// This is not part of the frozen score and was never given as repair feedback.
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import net from 'node:net';
const root=fileURLToPath(new URL('..',import.meta.url));const rows=[];
for(const name of ['original','0','1','2']){
 const candidate=name==='original'?join(root,'projects/kanboard/original-adapter'):join(root,'runs/kanboard/attempts',name,'freeze/execution-0000/candidate');
 const data=await mkdtemp(join(tmpdir(),'kan-regression-'));const port=await new Promise((r,j)=>{const s=net.createServer();s.on('error',j);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));})});
 const child=spawn(process.execPath,[join(candidate,'index.mjs'),'--port',String(port),'--data',data],{stdio:'ignore'});let n=0;const base='http://127.0.0.1:'+port;
 async function rpc(method,params){const r=await fetch(base+'/jsonrpc.php',{method:'POST',headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++n,method,params}),signal:AbortSignal.timeout(5000)});const v=await r.json();if(v.error)throw Error(JSON.stringify(v.error));return v.result;}
 try{for(let i=0;i<100;i++){try{await fetch(base,{signal:AbortSignal.timeout(500)});break;}catch{await new Promise(r=>setTimeout(r,100));}}
 const project=await rpc('createProject',{name:'Probe'}),columns=await rpc('getColumns',{project_id:project});
 const closed=await rpc('createTask',{project_id:project,title:'Closed'}),active=await rpc('createTask',{project_id:project,title:'Active',column_id:columns[1].id});
 await rpc('closeTask',{task_id:closed});const c=await rpc('getTask',{task_id:closed});
 const moved=await rpc('moveTaskPosition',{project_id:project,task_id:closed,swimlane_id:c.swimlane_id,column_id:columns[1].id,position:1});
 const afterMove=[await rpc('getTask',{task_id:closed}),await rpc('getTask',{task_id:active})].map(t=>({position:Number(t.position),is_active:Number(t.is_active)}));
 await rpc('openTask',{task_id:closed});const afterOpen=[await rpc('getTask',{task_id:closed}),await rpc('getTask',{task_id:active})].map(t=>({position:Number(t.position),is_active:Number(t.is_active)}));
 rows.push({version:name,moved,afterMove,afterOpen,passes:afterMove[0].position===1&&afterMove[1].position===2&&afterOpen[0].position===1&&afterOpen[1].position===2});
 }catch(e){rows.push({version:name,error:String(e)});}finally{if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([new Promise(r=>child.once('exit',r)),new Promise(r=>setTimeout(r,2000))]);if(child.exitCode===null)child.kill('SIGKILL');}await rm(data,{recursive:true,force:true});}
}
const report={purpose:'Post-run final-review probe replay, excluded from frozen compatibility scores',rows};await writeFile(new URL('kanboard-review-regression.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(report);
