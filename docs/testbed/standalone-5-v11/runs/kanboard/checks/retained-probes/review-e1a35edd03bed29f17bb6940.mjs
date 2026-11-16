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
const control=await rpc('createProject',{name:'Release',description:'Control'});
const rejected=await rpc('createProject',{description:'Missing name'});
const list=(await rpc('getAllProjects',{})).result;
const names=Array.isArray(list)?list.map(p=>p.name ?? null):list;
report(Number(control.result)>0 && rejected.error && JSON.stringify(names)==='["Release"]'?'pass':'fail',{control,rejected,names});
}catch(e){report('infrastructure',e.message);}finally{const timer=setTimeout(()=>child.kill('SIGKILL'),2500);child.kill('SIGTERM');await done;clearTimeout(timer);await rm(temp,{recursive:true,force:true});}
