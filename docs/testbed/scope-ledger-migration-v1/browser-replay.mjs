import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdirSync, readFileSync, mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {withBrowser} from '../../../scripts/testbed/mermaid-review/adapter.mjs';
import {executeProbe} from '../../../packages/harness/src/probes.mjs';
import {completed, hash, read, save, verify} from '../../../packages/harness/src/storage.mjs';

const archive = fileURLToPath(new URL('../scope-ledger-live-v1/',import.meta.url));
const base = mkdtempSync(join(tmpdir(),'mermaid-review-replay-'));
const reference = join(archive,'projects/mermaid/original-adapter');
const diag = read(join(archive,'diagnostics/mermaid/attempts/summary.json')).targets;
const original = read(join(archive,'diagnostics/mermaid/baseline-browser-v1/summary.json')).targets[0];
verify(reference, original.identity);
const label = 'Bypass';
const branch = shortcut => 'flowchart LR\nA[Start] --> B[Checkpoint]\nB -->'+(shortcut?'':'|Bypass|')+' C[Decide]\n'+(shortcut?'A -->|Bypass| C\n':'')+'C -->|Left| D[Alpha]\nC -->|Right| E[Beta]\nD --> F[Finish]\nE --> F';
const paint = {control:{label,diagram:branch(false)},sample:{label,diagram:branch(true)}};
const siblings = (left,right) => ({diagram:'flowchart TB\nA[Start] --> B['+left+']\nA --> C['+right+']\nB --> D[Done]\nC --> D', labels:[left,right]});
const overlap = {control:siblings('Draft','Review'),sample:siblings('漢'.repeat(24),'字'.repeat(24))};
const scenarios = [
  {name:'shortcut', spec:paint, historicalId:'retained-review-49fb6a98644cf38583ae786e-browser-v1'},
  {name:'siblings', spec:overlap, historicalId:'retained-review-a6166b25ed01260530d2d7a5-browser-v1'}
];
const results = [];
for (const round of [1,2]) for (const attempt of [0,1]) {
  const id = 'round-'+round+'-attempt-'+attempt;
  const dir = join(base,id), workspace = join(dir,'workspace'), probes = join(workspace,'probes');
  mkdirSync(probes,{recursive:true});
  const frozen = completed(join(archive,'round-'+round,'runs/mermaid/attempts',String(attempt),'freeze'));
  const candidate = join(frozen.dir,'candidate');
  const historical = diag.find(row=>row.id===id);
  verify(candidate, historical.identity);
  const request = join(dir,'request.json');
  save(request,{kind:'review',reference,candidate,workspace:join(workspace,'artifact'),probes,evidenceRound:attempt});
  await withBrowser(request,async envelope => {
    const [node,...prefix] = read(envelope).browserEvaluator.command.slice(0,-2);
    for (const {name,spec,historicalId} of scenarios) {
      const expected = historical.rows.find(r=>r.id===historicalId).status;
      const specPath = join(workspace,name+'.json'), output = join(probes,name+'.mjs');
      save(specPath,spec);
      const {stdout} = await promisify(execFile)(node,[...prefix,specPath,output]);
      const {observed,sha256} = JSON.parse(stdout);
      assert.equal(hash(readFileSync(output)),sha256);
      assert.equal(observed.reference.status,'pass',observed.reference.detail);
      assert.equal(observed.candidate.status,expected,observed.candidate.detail);
      for (const [role,target] of Object.entries({reference,candidate})) {
        const replay = await executeProbe(readFileSync(output),target,join(dir,'independent',name,role),{timeoutMs:30000});
        assert.equal(replay.status,observed[role].status,replay.detail);
      }
      results.push({id,name,sha256,observed,independentRepeat:true});
    }
  });
  verify(candidate,historical.identity);
}
verify(reference,original.identity);
console.log(JSON.stringify({scenarios,results},null,2));
