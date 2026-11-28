import {createReadStream,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {createInterface} from 'node:readline';
import {read} from './storage.mjs';

// Only open the rollout identified by this invocation's thread.started event.
async function codexTrace(sessionsDir,id,started){
 if(!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))return null;
 for(const offset of [0,-1,1]){
  const day=new Date(Date.parse(started)+offset*86400000).toISOString().slice(0,10);
  const dir=join(sessionsDir,...day.split('-'));
  if(!existsSync(dir))continue;
  const file=readdirSync(dir).find(name=>name.startsWith('rollout-')&&name.endsWith('-'+id+'.jsonl'));
  if(!file)continue;
  const events=[];let model=null,identity=false,ended=false,line=0;
  const stream=createReadStream(join(dir,file));
  for await(const row of createInterface({input:stream,crlfDelay:Infinity})){
   line++;const {type,payload,timestamp}=JSON.parse(row);
   if(type==='session_meta')identity=payload.id===id;
   if(type==='turn_context'&&payload.model)model=payload.model;
   if(type!=='event_msg')continue;
   if(payload.type==='task_complete')ended=true;
   const item=payload.item;
   if(payload.type==='item_completed'&&payload.thread_id===id&&item?.type==='SubAgentActivity'){
    events.push({line,timestamp,event:item.kind,worker:item.agent_thread_id,path:item.agent_path,model:item.model??null});
   }
  }
  if(identity)return {thread:id,file,model,ended,events};
 }
 return null;
}

export async function delegationEvidence({dir,adapter,builder,delegated,native,sessions,sessionsDir=join(process.env.CODEX_HOME||join(homedir(),'.codex'),'sessions')}){
 const requested={enabled:delegated,loopOwner:{adapter:adapter.type,model:adapter.model??null},worker:delegated?{adapter:builder.type,model:builder.model??null}:null};
 if(!delegated)return {requested,status:'disabled',workerCount:null};
 if(!native){
  const workers=readdirSync(dir).filter(name=>/^implementor-\d+$/.test(name)).sort().map(name=>{
   const evidence=read(join(dir,name,'provenance.json'));
   return {execution:name,launchedModel:evidence.requestedModel,providerSessions:evidence.providerSessions,status:'completed'};
  });
  return {requested,status:'observed',source:'harness-worker-invocations',workerCount:workers.length,workers};
 }
 if(adapter.type==='codex'&&sessions.length===1){
  try{
   const trace=await codexTrace(sessionsDir,sessions[0],read(join(dir,'invocation.json')).started);
   if(trace&&(trace.events.length||trace.ended)){
    return {requested,status:'observed',source:'codex-rollout',workerCount:new Set(trace.events.map(e=>e.worker).filter(Boolean)).size,trace};
   }
  }catch(e){return {requested,status:'unavailable',workerCount:null,reason:'Cannot read provider trace: '+e.message};}
 }
 return {requested,status:'unavailable',workerCount:null,reason:'No attributable worker lifecycle trace in the adapter output.'};
}
