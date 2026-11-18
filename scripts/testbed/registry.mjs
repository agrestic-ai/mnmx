/** Maintained testbed: portable inventory, independent validation and clean regeneration. */
import {readFileSync,writeFileSync,mkdirSync,cpSync,existsSync,rmSync,mkdtempSync,renameSync} from 'node:fs';
import {resolve,join,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runLoop} from './loop.mjs';
import {digest} from './replay.mjs';
import {builderConfiguration,treeHash,beginGeneration,finishGeneration,contentManifest as manifest} from './generation-log.mjs';

export const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n');
export function registry(){
 const data=read(join(root,'testbed/registry.json'));
 if(data.schemaVersion!==1||!Array.isArray(data.projects))throw Error('Unsupported registry');
 const ids=new Set();
 for(const p of data.projects){if(!/^[a-z0-9-]+$/.test(p.id)||ids.has(p.id))throw Error('Invalid/duplicate project');ids.add(p.id);if(!p.suites.length)throw Error('Empty validation suite');}
 return data.projects;
}
const matchesProject=(project,selector)=>selector==='all'||project.id===selector||project.profile===selector||project.cohort===selector||project.suites.some(s=>s.profile===selector);
export function selectProjects(selection=[]){
 const all=registry();if(!selection.length)return all;
 const selected=new Set();
 for(const name of selection){const matches=all.filter(p=>matchesProject(p,name));if(!matches.length)throw Error('Unknown project/profile: '+name);for(const p of matches)selected.add(p.id);}
 return all.filter(p=>selected.has(p.id));
}
export function configuration(project,output,source,{includeBrowser=true}={}){
 const base=join(root,'testbed/projects',project.id),validation=join(base,'validation');
 const inside=value=>{if(isAbsolute(value)||value.split(/[\\/]/).includes('..'))throw Error('Registry paths must stay within validation');return join(validation,value);};
 const suites=project.suites.filter(s=>includeBrowser||s.profile!=='browser');
 return {source:source??join(base,'generated'),bundle:join(base,'goals'),suiteRoot:validation,output:resolve(output),maxRepairs:0,timeoutMs:project.timeoutMs,builder:{handoff:true,timeoutMs:1000},suites:suites.map(s=>({...s,cases:inside(s.cases),command:s.command.map(v=>v.replaceAll('{validation}',validation))}))};
}
function evidenceSummary(rows,expected){
 const status=rows.some(r=>r.status==='infrastructure')?'infrastructure'
  :rows.some(r=>r.status!=='pass')?'fail'
  :rows.length===expected?'pass':rows.length?'incomplete':'not-run';
 return {status,passed:rows.filter(r=>r.status==='pass').length,total:rows.length};
}
export async function validate(project,output,source,options){
 const config=configuration(project,output,source,options);
 const result=await runLoop(config);
 const rows=existsSync(join(output,'attempt-0/results.json'))?read(join(output,'attempt-0/results.json')):[];
 const summary={project:project.id,status:result.status,passed:rows.filter(r=>r.status==='pass').length,total:rows.length,failures:rows.filter(r=>r.status!=='pass').map(r=>r.id),output};
 if(project.id==='task-app'){
  const browserCases=new Set(config.suites.filter(s=>s.profile==='browser').flatMap(s=>read(s.cases).map(c=>c.id)));
  const controllerCases=config.suites.filter(s=>s.profile!=='browser').flatMap(s=>read(s.cases));
  summary.controller=evidenceSummary(rows.filter(r=>r.entryId!=='ui'),controllerCases.filter(c=>c.entryId!=='ui').length);
  summary.staticUI=evidenceSummary(rows.filter(r=>r.entryId==='ui'&&!browserCases.has(r.id)),controllerCases.filter(c=>c.entryId==='ui').length);
  summary.browser=browserCases.size?evidenceSummary(rows.filter(r=>browserCases.has(r.id)),browserCases.size):{status:'not-run',passed:0,total:0};
 }
 return summary;
}
export function pinProject(directory){
 return Object.fromEntries(['goals','validation','generated'].map(part=>[part,manifest(join(directory,part))]));
}
export function verifyProject(directory,pinned){
 for(const [part,files] of Object.entries(pinned))if(JSON.stringify(manifest(join(directory,part)))!==JSON.stringify(files))throw Error('Builder modified protected '+part);
}
export async function regenerate(project,output,builder,{logDirectory,archive=true,archiveRepository=root}={}){
 output=resolve(output);
 const overlap=(a,b)=>a===b||a.startsWith(b+sep)||b.startsWith(a+sep);
 if(['testbed/projects','src','scripts','goals'].some(path=>overlap(output,join(root,path))))throw Error('Regeneration output overlaps protected inputs');
 if(existsSync(output))throw Error('Regeneration output already exists');
 const config=builderConfiguration(builder),canonical=join(root,'testbed/projects',project.id);
 const protectedInputs=pinProject(canonical);
 const log=beginGeneration(logDirectory??join(canonical,'agrestic-log'),project.id,config.workers,{previousSource:treeHash(join(canonical,'generated')),source:null,goals:treeHash(join(canonical,'goals')),validation:treeHash(join(canonical,'validation'))});
 const workspace=join(output,'generated'),goals=join(output,'goals');
 let stage='preparation',outcome={status:'error',stage},sourceHash=null,integrityPassed=false,primaryError=null;
 try{
  mkdirSync(output,{recursive:true});mkdirSync(workspace);
  cpSync(join(canonical,'goals'),goals,{recursive:true});
  const pinned=manifest(goals),request=join(output,'request.json');
  save(request,{project:project.id,goals,workspace,instructions:'Build from these goals in the initially empty workspace. Read all goal files. Do not read existing generated projects, validation suites, history or other repository files. Do not modify goals. Implement your own development tests; they do not count as independent validation.'});
  const argv=config.command.map(v=>v.replaceAll('{request}',request));stage='builder';
  const result=spawnSync(argv[0],argv.slice(1),{cwd:workspace,encoding:'utf8',timeout:1200000,maxBuffer:16*1024*1024});
  writeFileSync(join(output,'builder.stdout'),result.stdout??'');writeFileSync(join(output,'builder.stderr'),result.stderr??'');
  save(join(output,'builder.json'),{argv,status:result.status,error:result.error?.message,isolation:'Instruction only; use an externally sandboxed builder for filesystem isolation.'});
  stage='integrity';verifyProject(canonical,protectedInputs);
  if(JSON.stringify(manifest(goals))!==JSON.stringify(pinned))throw Error('Builder modified goals');
  integrityPassed=true;
  if(result.error||result.status!==0){stage='builder';outcome={status:'error',stage,exitCode:result.status,reason:result.error?'process-error':'nonzero-exit'};throw Error('Builder failed; see '+output);}
  sourceHash=treeHash(workspace);stage='validation';
  const checked=await validate(project,join(output,'check'),workspace);
  verifyProject(canonical,protectedInputs);
  outcome={status:checked.status,stage,passed:checked.passed,total:checked.total,failures:checked.failures};
  save(join(output,'summary.json'),{...checked,runId:log.record.runId,generationLog:relative(root,log.path)});return checked;
 }catch(error){
  primaryError=error;
  if(outcome.reason===undefined)outcome={status:'error',stage,reason:'execution-failed'};
  throw error;
 }finally{
  // A partial or failed build is still useful comparison history; raw failure text stays local.
  const frozen=join(output,'check/attempt-0/candidate');
  const archivedSource=existsSync(frozen)?frozen:workspace;
  const archivedGoals=existsSync(join(output,'check/requirements'))?join(output,'check/requirements'):goals;
  const archivedValidation=existsSync(join(output,'check/probes'))?join(output,'check/probes'):join(canonical,'validation');
  try{
   verifyProject(canonical,protectedInputs);
   if(treeHash(goals)!==log.record.hashes.goals)throw Error('Copied goals changed');
   if(treeHash(archivedGoals)!==log.record.hashes.goals||treeHash(archivedValidation)!==log.record.hashes.validation)throw Error('Frozen evaluator inputs changed');
   if(existsSync(frozen)&&JSON.stringify(manifest(frozen))!==JSON.stringify(read(join(output,'check/attempt-0/artifact.json')).files))throw Error('Checked candidate changed');
   if(existsSync(archivedSource))sourceHash=treeHash(archivedSource);
  }catch(error){integrityPassed=false;sourceHash=null;outcome={status:'error',stage:'integrity',reason:'inputs-changed'};primaryError??=error;}
  finishGeneration(log,outcome,sourceHash);
  let archiveError;
  if(archive&&integrityPassed&&sourceHash&&Object.keys(manifest(archivedSource)).length){
   try{
    const {snapshot}=await import('./history.mjs');
    const revision=await snapshot({repo:archiveRepository,project:project.id,runId:log.record.runId,sourceDirectory:archivedSource,goalsDirectory:archivedGoals,validationDirectory:archivedValidation,metadata:log.record});
    log.record.archivedRevision=revision.commit;log.record.archiveTag=revision.tag;log.record.archiveTree=revision.tree;
   }catch(error){archiveError=error;log.record.archiveStatus='failed';}
  }else log.record.archiveStatus=archive?(integrityPassed?'empty-source':'integrity-not-established'):'disabled';
  const record=finishGeneration(log,outcome,sourceHash);
  if(existsSync(output))save(join(output,'generation.json'),record);
  if(primaryError)throw primaryError;
  if(archiveError)throw archiveError;
 }
}
/** Publish source and provenance together; rollback preserves the previous complete project. */
export function publishPromotion(directory,candidate,provenance,{rename=renameSync}={}){
 const before=manifest(directory),staging=mkdtempSync(directory+'-staging-'),backup=staging+'-previous';
 let moved=false,published=false;
 try{
  cpSync(directory,staging,{recursive:true});
  rmSync(join(staging,'generated'),{recursive:true});cpSync(candidate,join(staging,'generated'),{recursive:true});
  save(join(staging,'generation.json'),provenance);
  if(JSON.stringify(manifest(directory))!==JSON.stringify(before))throw Error('Project changed during promotion');
  rename(directory,backup);moved=true;
  try{rename(staging,directory);published=true;}catch(error){rename(backup,directory);moved=false;throw error;}
 }finally{
  if(!published)rmSync(staging,{recursive:true,force:true});
  if(published&&moved)rmSync(backup,{recursive:true});
 }
}
export async function promote(project,source,output,{directory=join(root,'testbed/projects',project.id)}={}){
 const pinned=pinProject(directory);
 // Always rerun independent checks; never trust a caller-supplied success report.
 const checked=await validate(project,output,resolve(source));verifyProject(directory,pinned);if(checked.status!=='pass')return checked;
 const candidate=join(output,'attempt-0/candidate'),generationPath=join(resolve(source),'../generation.json');
 const generation=existsSync(generationPath)?read(generationPath):null;
 const linked=generation?.project===project.id&&generation.hashes?.source===treeHash(candidate)?{runId:generation.runId,archivedRevision:generation.archivedRevision,archiveTag:generation.archiveTag}:null;
 const previous=join(directory,'generation.json');
 publishPromotion(directory,candidate,{method:'Independent validation through Agrestic before promotion',source:relative(root,resolve(source)),generation:linked,files:manifest(candidate),goals:pinned.goals,validation:pinned.validation,previous:existsSync(previous)?{generationSha256:digest(readFileSync(previous))}:project.provenance});
 return checked;
}
export async function main(args){
 const [command='list',...rest]=args;
 if(command==='list'){console.log(JSON.stringify(selectProjects(rest),null,2));return;}
 const outputIndex=rest.indexOf('--output');let output;
 if(outputIndex>=0){if(!rest[outputIndex+1]||rest[outputIndex+1].startsWith('--'))throw Error('--output requires a path');output=resolve(rest[outputIndex+1]);rest.splice(outputIndex,2);}
 const sourceIndex=rest.indexOf('--source');let source;
 if(sourceIndex>=0){if(!rest[sourceIndex+1]||rest[sourceIndex+1].startsWith('--'))throw Error('--source requires a path');if(command!=='validate')throw Error('--source is only supported by validate');source=resolve(rest[sourceIndex+1]);rest.splice(sourceIndex,2);}
 const runs=join(root,'testbed/runs');mkdirSync(runs,{recursive:true});output??=join(runs,new Date().toISOString().replaceAll(':','-'));
 if(command==='validate'){
  const selectors=rest.length?rest:['core'];
  const selected=selectProjects(selectors);
  if(source&&(selected.length!==1||rest.length!==1||rest[0]!==selected[0].id))throw Error('--source requires exactly one explicit project ID');
  if(existsSync(output))throw Error('Output already exists');mkdirSync(output,{recursive:true});const summaries=[];
  for(const p of selected){
   const includeBrowser=selectors.some(selector=>selector!=='core'&&matchesProject(p,selector));
   let result;try{result=await validate(p,join(output,p.id),source,{includeBrowser});}catch(error){result={project:p.id,status:'error',error:error.message};}
   summaries.push(result);console.log(JSON.stringify(result));
  }
  save(join(output,'summary.json'),summaries);if(summaries.some(s=>s.status!=='pass'))process.exitCode=1;return;
 }
 if(command==='regenerate'||command==='promote'){
  if(rest.length!==2)throw Error(command+' requires PROJECT and '+(command==='regenerate'?'BUILDER_ARGV_JSON_FILE':'SOURCE_DIRECTORY'));
  const p=registry().find(p=>p.id===rest[0]);if(!p)throw Error('Unknown project');
  const checked=command==='regenerate'?await regenerate(p,output,read(resolve(rest[1]))):await promote(p,rest[1],output);
  console.log(JSON.stringify(checked));if(checked.status!=='pass')process.exitCode=1;return;
 }
 throw Error('Usage: registry.mjs list|validate [all|core|service|browser|PROJECT...] [--output PATH] [--source DIRECTORY]; regenerate PROJECT BUILDER_ARGV_JSON_FILE; promote PROJECT SOURCE_DIRECTORY');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
