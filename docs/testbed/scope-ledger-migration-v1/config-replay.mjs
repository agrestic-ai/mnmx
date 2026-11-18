// Exercise the ordinary installed harness config loader and its configured suite command.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {archive,prepare,mappings} from './migration.mjs';
import {completed,read,verify} from '../../../packages/harness/src/storage.mjs';
import {argv} from '../../../packages/harness/src/process.mjs';

const installed = resolve(process.argv[2]);
const {normalize} = await import(pathToFileURL(join(installed,'src/contracts.mjs')));
const evidence = {};
const scratch = mkdtempSync(join(tmpdir(),'scope-config-replay-'));
for (const project of Object.keys(mappings)) {
  const dir = join(scratch,project);
  const report = prepare(project,dir);
  const config = normalize(read(join(dir,'config.json')),dir);
  const frozen = completed(join(archive,'round-2/runs',project,'attempts/1/freeze'));
  const candidate = join(frozen.dir,'candidate');
  verify(candidate,frozen.result.identity.files);
  const suite = config.checks.visible.find(s=>s.id==='retained-visible');
  const [bin,...args] = argv(suite.command,{candidate,checks:config.checks.root,node:process.execPath});
  const rows = JSON.parse(execFileSync(bin,args,{encoding:'utf8',timeout:config.checkTimeoutMs}));
  verify(candidate,frozen.result.identity.files);
  assert.deepEqual(rows.map(r=>r.id),report.retainedGateIds);
  assert.deepEqual(rows.filter(r=>r.status!=='pass').map(r=>[r.id,r.status]),
    mappings[project].filter(m=>m.disposition==='required').map(m=>[m.id,'fail']));
  evidence[project]={harness:read(join(installed,'package.json')).version,unresolvedExpectationIds:report.unresolvedExpectationIds,rows};
}
console.log(JSON.stringify(evidence,null,2));
