/** Replay the recorded Terra repair through the real loop; no model invocation is claimed. */
import {readFileSync,writeFileSync,mkdirSync,unlinkSync,existsSync,mkdtempSync} from 'node:fs';
import {join,resolve,dirname,isAbsolute} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {runLoop} from './loop.mjs';
import {digest,verify} from './replay.mjs';
const self=fileURLToPath(import.meta.url);
const project=fileURLToPath(new URL('../../docs/testbed/oss-20/projects/regexparam/',import.meta.url));
const proof=join(project,'feedback-loop');
const read=path=>JSON.parse(readFileSync(path,'utf8'));

if(process.argv[2]==='--apply-recorded-repair') {
  const requestPath=resolve(process.argv[3]),request=read(requestPath),patch=read(join(proof,'recorded-repair.json'));
  verify(request.workspace,patch.originalFiles);
  verify(request.bundle,patch.requirements);
  if(!patch.requiredFailedCaseIds.every(id=>request.feedback.failedCaseIds.includes(id))) throw Error('Recorded repair does not match this feedback');
  // Validate the entire patch before changing files. A new original requires a new repair.
  for(const change of patch.changes) {
    if(isAbsolute(change.path)||change.path.split(/[\\/]/).some(s=>s==='..'||s==='')) throw Error('Invalid patch path');
    const path=join(request.workspace,change.path);
    const current=existsSync(path)?digest(readFileSync(path)):null;
    if(current!==change.beforeSha256) throw Error(`Repair precondition changed: ${change.path}`);
  }
  for(const change of patch.changes) {
    const path=join(request.workspace,change.path);
    if(change.content===null) unlinkSync(path);
    else {mkdirSync(dirname(path),{recursive:true});writeFileSync(path,change.content);}
  }
  writeFileSync(join(dirname(requestPath),'response.json'),JSON.stringify({requestHash:request.requestHash})+'\n');
} else {
  if(process.argv.length>3) throw Error('Usage: node scripts/testbed/regexparam-demo.mjs [new-output-directory]');
  const output=process.argv[2]?resolve(process.argv[2]):join(mkdtempSync(join(tmpdir(),'agrestic-regexparam-proof-')),'run');
  const suiteRoot=join(proof,'suite');
  const config={source:join(project,'iteration-2/frozen'),bundle:join(project,'iteration-2/bundle'),suiteRoot,
    suites:[{id:'stable',cases:join(suiteRoot,'stable-cases.json'),command:[process.execPath,join(suiteRoot,'stable-probes.mjs'),'{candidate}']},
      {id:'extra',cases:join(suiteRoot,'extra-cases.json'),command:[process.execPath,join(suiteRoot,'extra-probes.mjs'),'{candidate}/index.js']}],
    output,maxRepairs:2,timeoutMs:10000,builder:{command:[process.execPath,self,'--apply-recorded-repair','{request}']}};
  const summary=await runLoop(config);
  console.log(JSON.stringify({demonstration:'Recorded Terra repair replay; checks and gates execute afresh',...summary},null,2));
  if(summary.status!=='pass')process.exitCode=1;
}
