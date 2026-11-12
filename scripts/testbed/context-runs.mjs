/** Append-only preparation and freezing for the inherited-context reconstruction series. */
import {cpSync,readdirSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join,basename,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {manifest,verify,digest,readGoalBundle} from './replay.mjs';
import {runLoop} from './loop.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx'});
export function artifactManifest(root){
  const files={};
  function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const path=join(dir,entry.name);
    if(entry.isSymbolicLink())throw Error('Artifact symlink forbidden: '+path);
    if(entry.isDirectory())walk(path);else if(entry.isFile())files[relative(root,path)]=digest(readFileSync(path));
  }}
  walk(root);return files;
}
export function prepare(project,iteration=1,options={}){
  if(!/^[a-z][a-z0-9-]+$/.test(project)||!Number.isInteger(iteration)||iteration<1)throw Error('Invalid project/iteration');
  const source=options.bundle?resolve(options.bundle):join(root,'docs/testbed/context-v1/projects',project,'bundle');
  readGoalBundle(source);
  const run=join(root,'docs/testbed/context-validation/runs',project,`iteration-${iteration}`);
  if(existsSync(run))throw Error('Run already prepared: '+run);
  mkdirSync(run,{recursive:true});cpSync(source,join(run,'bundle'),{recursive:true});
  const requirements=manifest(join(run,'bundle'));save(join(run,'input-manifest.json'),requirements);
  const sandbox=mkdtempSync(join(tmpdir(),`agrestic-context-${project}-`));
  cpSync(join(run,'bundle'),join(sandbox,'bundle'),{recursive:true});mkdirSync(join(sandbox,'output'));
  const state={project,iteration,run,bundle:join(sandbox,'bundle'),output:join(sandbox,'output'),sourceBundle:source,...(options.suiteConfig?{suiteConfig:resolve(options.suiteConfig)}:{}),isolation:'fresh-context agent; shared-filesystem instruction isolation',created:new Date().toISOString()};
  save(join(run,'prepared.json'),state);return state;
}
export function freeze(run){
  const state=read(join(run,'prepared.json'));const requirements=read(join(run,'input-manifest.json'));
  verify(join(run,'bundle'),requirements);verify(state.bundle,requirements);
  if(existsSync(join(run,'artifact.json')))throw Error('Artifact already frozen');
  if(!existsSync(join(state.output,'BUILDER-REPORT.md')))throw Error('Builder report missing');
  const frozen=join(run,'frozen');if(existsSync(frozen))throw Error('Partial freeze requires investigation');
  cpSync(state.output,frozen,{recursive:true,filter:p=>!['node_modules','.git'].includes(basename(p))});
  const archive=join(run,'reconstruction.tar.gz');execFileSync('tar',['-czf',archive,'-C',frozen,'.']);
  const artifact={sha256:digest(readFileSync(archive)),files:artifactManifest(frozen),frozen,created:new Date().toISOString()};
  save(join(run,'artifact.json'),artifact);return artifact;
}
export async function evaluate(run){
  const state=read(join(run,'prepared.json')),artifact=read(join(run,'artifact.json'));
  verify(join(run,'bundle'),read(join(run,'input-manifest.json')));if(JSON.stringify(artifactManifest(artifact.frozen))!==JSON.stringify(artifact.files))throw Error('Frozen artifact changed');
  if(digest(readFileSync(join(run,'reconstruction.tar.gz')))!==artifact.sha256)throw Error('Frozen archive changed');
  const suite=read(state.suiteConfig??join(root,'docs/testbed/context-validation/suites',state.project,'suite-config.json'));
  const config={source:artifact.frozen,bundle:join(run,'bundle'),suiteRoot:suite.suiteRoot,suites:suite.suites,output:join(run,'check'),maxRepairs:0,timeoutMs:180000,builder:{handoff:true,timeoutMs:1000}};
  save(join(run,'evaluation-config.json'),config);
  return await runLoop(config);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [command,arg,iteration,bundle,suiteConfig]=process.argv.slice(2);
  console.log(JSON.stringify(command==='prepare'?prepare(arg,Number(iteration??1),{bundle,suiteConfig}):command==='freeze'?freeze(resolve(arg)):command==='evaluate'?await evaluate(resolve(arg)):(()=>{throw Error('Expected prepare <project> [iteration] or freeze <run>')})(),null,2));
}
