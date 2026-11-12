/** Recheck selected frozen builds against expanded suites with the current engine. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {artifactManifest} from './context-runs.mjs';
import {verify,digest} from './replay.mjs';
import {runLoop} from './loop.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const base=join(root,'docs/testbed/context-validation');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const iterations={redis:2,ripgrep:3,excalidraw:2,dlv:2,dset:2,flattie:2,klona:2,'p-retry':3,'p-timeout':2,tinydate:2};
const projects=read(join(root,'docs/testbed/context-v1/migration.json')).projects.map(p=>p.project);
const requested=process.argv.slice(2);
for(const project of requested)assert.ok(projects.includes(project),'Unknown project '+project);
for(const project of (requested.length?requested:projects)){
  const run=join(base,'runs',project,`iteration-${iterations[project]??1}`);
  const artifact=read(join(run,'artifact.json'));
  verify(join(run,'bundle'),read(join(run,'input-manifest.json')));
  assert.deepEqual(artifactManifest(artifact.frozen),artifact.files,'Frozen source changed');
  assert.equal(digest(readFileSync(join(run,'reconstruction.tar.gz'))),artifact.sha256,'Archive changed');
  const suite=read(join(base,'suites-v2',project,'suite-config.json'));
  const output=join(base,'final-pass-1',project);
  const config={source:artifact.frozen,bundle:join(run,'bundle'),suiteRoot:suite.suiteRoot,suites:suite.suites,output,maxRepairs:0,timeoutMs:180000,builder:{handoff:true,timeoutMs:1000}};
  mkdirSync(join(base,'final-pass-1'),{recursive:true});
  writeFileSync(output+'.selection.json',JSON.stringify({project,run,artifactSha256:artifact.sha256,config},null,2)+'\n',{flag:'wx'});
  const result=await runLoop(config);
  console.log(JSON.stringify({project,status:result.status,output}));
  if(result.status!=='pass')process.exitCode=1;
}
