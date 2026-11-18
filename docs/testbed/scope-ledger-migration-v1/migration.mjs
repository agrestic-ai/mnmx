import assert from 'node:assert/strict';
import {readFileSync, mkdirSync, cpSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hash, read, save, completed} from '../../../packages/harness/src/storage.mjs';
import {assertScopeGates, recordScope, scopeHistory, scopeMapping, validateScope, scopeSummary} from '../../../packages/harness/src/scope.mjs';

export const here = fileURLToPath(new URL('.',import.meta.url));
export const archive = resolve(here,'../scope-ledger-live-v1');
export const mappings = read(join(here,'mappings.json'));
export function projectInputs(project) {
  const projectDir = join(archive,'projects',project);
  const baseDir = join(archive,'round-2/projects',project);
  const checks = join(archive,project==='mermaid'?'legacy-diagnostics-calibrated':'legacy-diagnostics',project,'checks');
  const registry = read(join(checks,'retained-probes.json'));
  const ledger = read(join(archive,'round-2',project+'-final-ledger.json'));
  assert.deepEqual(ledger,scopeHistory(join(archive,'round-2/runs',project)));
  const goals = join(projectDir,'goals');
  const history = structuredClone(ledger);
  const mapped = mappings[project].map(mapping=>{
    const pin = registry.find(p=>p.id===mapping.id);
    const bytes = readFileSync(join(checks,pin.file));
    assert.equal(hash(bytes),mapping.sha256);
    assert.equal(pin.sha256,mapping.sha256);
    const old = ledger.decisions.findLast(d=>d.expectationId===mapping.expectationId);
    const scope = {expectationId:mapping.expectationId,expectation:mapping.expectation??old.expectation,
      basis:'requirement',newExpectationReason:old?null:mapping.rationale,reconsiderationReason:null};
    const finding = {...pin.finding,classification:mapping.disposition==='required'?'explicit':'ambiguous',scope,scopeJustification:mapping.rationale};
    const result = scopeMapping(ledger,finding);
    assert.ok(!result.error && !result.conflict, result.error??'Conflicts with previous scope');
    const record = recordScope(ledger,finding,mapping.disposition,mapping.rationale,{
      kind:'review',reviewer:'Codex migration review',source:'scope-ledger-migration-v1/mappings.json#'+mapping.expectationId,
      evidence:'scope-ledger-live-v1/diagnostics/'+project+'/attempts/summary.json#'+pin.id+'; probe sha256 '+pin.sha256
    });
    return {pin:{...pin,finding},bytes,record};
  });
  validateScope(ledger,goals);
  assert.deepEqual(ledger.decisions.slice(0,history.decisions.length),history.decisions);
  return {baseDir,projectDir,goals,ledger,mapped};
}

// Produce an ordinary, runnable harness config from sealed inputs in a new directory.
export function prepare(project, out) {
  const {baseDir,projectDir,goals,ledger,mapped} = projectInputs(project);
  const frozen = read(join(baseDir,'input-manifest.json')).trees[0].files;
  for (const [path,digest] of Object.entries(frozen)) assert.equal(hash(readFileSync(join(baseDir,path))),digest);
  mkdirSync(out);
  const checks = join(out,'checks');
  cpSync(join(baseDir,'checks'),checks,{recursive:true});
  const config = read(join(baseDir,'config.json'));
  const pins = read(join(checks,'retained-probes.json')), cases = read(join(checks,'retained-cases.json'));
  const fromRoundTwo = [];
  for (const n of [0,1]) {
    const attempt = join(archive,'round-2/runs',project,'attempts',String(n));
    for (const p of completed(join(attempt,'evidence')).result.accepted) {
      // Absolute sourcePath in the historical seal is rooted in the original checkout.
      const suffix = p.sourcePath.split('/scope-ledger-live-v1/')[1];
      const bytes = readFileSync(join(archive,suffix));
      fromRoundTwo.push({pin:{...p,id:'retained-'+p.id,file:'retained-probes/'+p.id+'.mjs'},bytes});
    }
  }
  for (const {pin,bytes} of [...fromRoundTwo,...mapped.filter(m=>m.record.disposition==='required')]) {
    assert.equal(hash(bytes),pin.sha256);
    assert.ok(!cases.some(c=>c.id===pin.id),'Duplicate retained gate');
    const {id,goalId,entryId,file,sha256} = pin;
    writeFileSync(join(checks,file),bytes,{flag:'wx'});
    pins.push(pin); cases.push({id,goalId,entryId,scenario:pin.finding.expected,expected:pin.finding.expected});
    config.repairChecks.push({id,goalId,entryId,file,sha256});
  }
  assertScopeGates(ledger,cases,pins);
  const write = (path,data)=>writeFileSync(path,JSON.stringify(data,null,2)+'\n');
  write(join(checks,'retained-probes.json'),pins); write(join(checks,'retained-cases.json'),cases);
  save(join(out,'scope-ledger.json'),ledger);
  config.scopeLedger = {file:'./scope-ledger.json',sha256:hash(readFileSync(join(out,'scope-ledger.json')))};
  config.bundle=goals; config.reviewerProbes.original=join(projectDir,'original-adapter');
  config.agents.reviewer.command = project==='mermaid'
    ? ['{node}',resolve(here,'../../../scripts/testbed/mermaid-review/adapter.mjs'),'{request}']
    : ['{node}',join(archive,'adapters/review-with-scope.mjs'),project,'{request}'];
  save(join(out,'config.json'),config);
  return {retainedGateIds:cases.map(c=>c.id),...scopeSummary(ledger)};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [project,dest]=process.argv.slice(2);
  if (!Object.hasOwn(mappings,project)||!dest) throw Error('Usage: migration.mjs kanboard|mermaid NEW_DIRECTORY');
  console.log(JSON.stringify(prepare(project,resolve(dest)),null,2));
}
