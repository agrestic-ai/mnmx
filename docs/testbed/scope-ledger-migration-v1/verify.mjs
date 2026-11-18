import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {executeProbe} from '../../../packages/harness/src/probes.mjs';
import {completed,hash,read,verify} from '../../../packages/harness/src/storage.mjs';
import {archive,here,mappings,prepare,projectInputs} from './migration.mjs';

const scratch = mkdtempSync(join(tmpdir(),'scope-migration-replay-'));
const baseline = read(join(archive,'runtime/external-original-verification.json')).kanboard;
assert.equal(hash(readFileSync(baseline.archive)),baseline.sha256);
const runtime = process.env.FRANKENPHP??baseline.runtime;
assert.equal(hash(readFileSync(runtime)),baseline.runtimeSha256);
execFileSync('tar',['-xzf',baseline.archive,'-C',scratch]);
process.env.KANBOARD_ORIGINAL_ROOT=join(scratch,'kanboard-1.2.48');
process.env.FRANKENPHP=resolve(runtime);
const evidence = {};
for (const project of Object.keys(mappings)) {
  const configDir = join(scratch,project+'-config');
  const configReport = prepare(project, configDir);
  const {mapped,projectDir,ledger} = projectInputs(project);
  assert.deepEqual(read(join(here,project+'-ledger.json')),ledger);
  const recorded = read(join(archive,'diagnostics',project,'attempts/summary.json')).targets;
  const originals = read(join(archive,'diagnostics',project,project==='mermaid'?'baseline-browser-v1':'baseline','summary.json')).targets;
  assert.equal(originals.length,1);
  const targets = [{id:'original',path:join(projectDir,'original-adapter'),prior:originals[0]}];
  for (const round of [1,2]) for (const n of [0,1]) {
    const id = 'round-'+round+'-attempt-'+n;
    const frozen = completed(join(archive,'round-'+round,'runs',project,'attempts',String(n),'freeze'));
    const prior = recorded.find(t=>t.id===id);
    assert.deepEqual(frozen.result.identity.files,prior.identity);
    targets.push({id,path:join(frozen.dir,'candidate'),prior});
  }
  const rows=[];
  for (const t of targets) {
    verify(t.path,t.prior.identity);
    const observations=[];
    for (const {record,pin,bytes} of mapped) {
      const previous=t.prior.rows.find(r=>r.id===pin.id);
      assert.ok(previous && ['pass','fail'].includes(previous.status));
      const repeats=[];
      for (const n of [1,2]) {
        const result=await executeProbe(bytes,t.path,join(scratch,project,t.id,pin.id,String(n)),{timeoutMs:60000});
        assert.equal(result.status,previous.status,project+'/'+t.id+'/'+pin.id+': '+result.detail);
        repeats.push(result);
      }
      if(t.id==='original') assert.equal(previous.status,'pass');
      if(t.id==='round-2-attempt-1') assert.equal(previous.status,'fail');
      const gate=configReport.retainedGateIds.includes(pin.id);
      assert.equal(gate,record.disposition==='required');
      observations.push({id:pin.id,decisionId:record.id,gate,archived:previous.status,repeats});
    }
    verify(t.path,t.prior.identity);
    rows.push({id:t.id,files:t.prior.identity,observations});
  }
  evidence[project]={...configReport,rows};
}
console.log(JSON.stringify(evidence,null,2));
