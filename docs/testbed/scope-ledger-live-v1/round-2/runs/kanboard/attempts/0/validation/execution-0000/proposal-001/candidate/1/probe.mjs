import {spawn} from 'node:child_process';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const invalid = {id:"missing",method:"createProject",params:{name:"Missing version must not create",description:"unexpected"}};
const entry=resolve(process.argv[2],'index.mjs');
let dir, child, ended, exit, launchError, stderr='', healthy=false, stage='entrypoint';
function outcome(status,detail){return {status,detail};}
async function run(){
  try {await access(entry);} catch(e){if(e.code==='ENOENT')return outcome('fail','Missing index.mjs');throw e;}
  stage='allocate loopback port';
  const reservation=createServer();
  const port=await new Promise((ok,no)=>{
    reservation.once('error',no);
    reservation.listen(0,'127.0.0.1',()=>{
      const {port}=reservation.address();
      reservation.close(e=>e?no(e):ok(port));
    });
  });
  dir=await mkdtemp(join(tmpdir(),'kanboard-rpc-review-'));
  stage='start service';
  child=spawn(process.execPath,[entry,'--port',String(port),'--data',dir],{cwd:dir,stdio:['ignore','ignore','pipe']});
  child.stderr.on('data',b=>{stderr=(stderr+b).slice(-1800);});
  ended=new Promise(ok=>{
    child.once('error',e=>{launchError=e;ok();});
    child.once('close',(code,signal)=>{exit={code,signal};ok();});
  });
  const base='http://127.0.0.1:'+port;
  async function rpc(body){
    const response=await fetch(base+'/jsonrpc.php',{method:'POST',headers:{
      'Content-Type':'application/json',Authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64')
    },body:JSON.stringify(body),signal:AbortSignal.timeout(3000)});
    const raw=await response.text();
    let json;
    try{json=JSON.parse(raw);}catch(e){if(!(e instanceof SyntaxError))throw e;}
    return {http:response.status,raw,json};
  }
  for(let i=0;;i++){
    if(launchError)throw launchError;
    if(exit)throw Error('Adapter exited during startup');
    try{await (await fetch(base,{signal:AbortSignal.timeout(500)})).arrayBuffer();break;}
    catch(e){if(i>=49 || !['ECONNREFUSED','UND_ERR_SOCKET'].includes(e.cause?.code) && e.name!=='TimeoutError')throw e;}
    await delay(100);
  }
  const params={name:'RPC review fixture',description:'retained'};
  stage='valid named createProject control';
  const control=await rpc({jsonrpc:'2.0',id:'control',method:'createProject',params});
  if(control.json?.id!=='control'||!Number.isInteger(control.json.result)||control.json.result<=0)
    return outcome('fail',stage+': '+control.raw);
  healthy=true;
  stage='invalid request '+JSON.stringify(invalid);
  const reply=await rpc(invalid);
  stage='post-request state read';
  const state=await rpc({jsonrpc:'2.0',id:'after',method:'getAllProjects',params:{}});
  const projects=state.json?.result;
  const kept=state.json?.id==='after'&&Array.isArray(projects)&&projects.length===1&&
    Number(projects[0].id)===control.json.result&&projects[0].name===params.name&&projects[0].description===params.description;
  const rpcError=reply.json?.jsonrpc==='2.0'&&reply.json.error&&typeof reply.json.error==='object'&&
    !Object.hasOwn(reply.json,'result');
  return outcome(rpcError&&kept?'pass':'fail',JSON.stringify({input:invalid,http:reply.http,response:reply.raw,
    projects:Array.isArray(projects)?projects.map(({id,name,description})=>({id,name,description})):state.raw}));
}

let result;
try{result=await run();}
catch(e){
  if(healthy&&ended)await Promise.race([ended,delay(200)]);
  const code=e.cause?.code??e.code;
  const resource=/EADDRINUSE|EACCES|EPERM|EMFILE|ENFILE|ENOSPC|ENOMEM|resource temporarily unavailable|command not found/i.test(stderr);
  const disconnected=['ECONNRESET','ECONNREFUSED','EPIPE','UND_ERR_SOCKET'].includes(code);
  const product=healthy&&!launchError&&!exit?.signal&&!resource&&disconnected;
  result=outcome(product?'fail':'infrastructure',JSON.stringify({stage,error:String(e),code,exit,stderr}));
}
finally{
  if(child?.pid&&!exit){
    child.kill('SIGTERM');
    const alarm=setTimeout(()=>child.kill('SIGKILL'),3000);
    try{await ended;}finally{clearTimeout(alarm);}
  }
  if(dir)await rm(dir,{recursive:true,force:true});
}
console.log(JSON.stringify(result));
