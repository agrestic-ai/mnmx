/** Compact, caller-attributed generation history; no prompts or command output. */
import {mkdirSync,writeFileSync,readdirSync,readFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {randomUUID} from 'node:crypto';
import {digest} from './replay.mjs';

const text=(value,name,max=200)=>{
 if(typeof value!=='string'||!value.trim()||value.length>max)throw Error(`Invalid builder ${name}`);
 return value;
};
function worker(value,defaults={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid contributor');
 return {model:text(value.model??defaults.model,'model'),role:text(value.role??defaults.role??'builder','role'),task:text(value.task??defaults.task??'Build the project from its goal bundle','task',2000),attribution:'caller-reported'};
}
export function builderConfiguration(input){
 const value=Array.isArray(input)?{command:input,model:'unknown'}:input;
 if(!value||typeof value!=='object')throw Error('Builder configuration required');
 const command=value.command;
 if(!Array.isArray(command)||!command.length||command.some(v=>typeof v!=='string')||!command.some(v=>v.includes('{request}')))throw Error('Builder command must be an argv array containing {request}');
 if(value.contributors!==undefined&&(!Array.isArray(value.contributors)||value.contributors.length>32))throw Error('Invalid contributors');
 return {command,workers:[worker(value),...(value.contributors??[]).map(v=>worker(v,{role:'contributor'}))]};
}
export function contentManifest(directory){
 const files={};
 function walk(path){for(const entry of readdirSync(path,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const child=join(path,entry.name);
  if(entry.isSymbolicLink())throw Error('Symlink in generation input');
  if(entry.isDirectory())walk(child);else if(entry.isFile())files[relative(directory,child)]=digest(readFileSync(child));else throw Error('Unsupported generation input');
 }}
 walk(directory);return files;
}
export const treeHash=directory=>digest(JSON.stringify(contentManifest(directory)));
export function beginGeneration(directory,project,workers,hashes){
 const startedAt=new Date().toISOString(),runId=startedAt.replaceAll(':','-')+'-'+randomUUID();
 const record={schemaVersion:1,runId,project,kind:'regeneration',startedAt,endedAt:null,durationMs:null,workers,hashes,result:{status:'running',stage:'preparation'},archivedRevision:null};
 mkdirSync(directory,{recursive:true});const path=join(directory,runId+'.json');
 writeFileSync(path,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
 return {record,path};
}
export function finishGeneration(log,result,sourceHash){
 const endedAt=log.record.endedAt??new Date().toISOString();
 Object.assign(log.record,{endedAt,durationMs:Date.parse(endedAt)-Date.parse(log.record.startedAt),result});
 log.record.hashes.source=sourceHash;
 writeFileSync(log.path,JSON.stringify(log.record,null,2)+'\n');return log.record;
}
