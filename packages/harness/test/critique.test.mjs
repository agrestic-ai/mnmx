import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {critique} from '../src/harness.mjs';
import {read} from '../src/storage.mjs';
import {snapshotProject} from '../src/critique-project.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'mnmx-critique-test-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const project = join(root, 'app');
  const bundle = join(root, 'bundle');
  mkdirSync(project);
  mkdirSync(bundle);
  writeFileSync(join(project, 'setup.md'), 'Set CONFIG before running setup.');
  const goals = ['a', 'b', 'c', 'legacy'].map(id => ({
    id, statement: 'Make ' + id + ' easy to use.', owner: 'op:ana', nextReview: {on: 'release'},
    ...(id === 'legacy' ? {} : {critique: 'What makes ' + id + ' difficult?'}),
  }));
  writeFileSync(join(bundle, 'goals.json'), JSON.stringify(goals));
  const adapter = join(root, 'reviewer.mjs');
  writeFileSync(adapter, `
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const req = JSON.parse(readFileSync(process.argv[2]));
const fault = process.argv[3];
const result = {requestHash: req.requestHash};
if (req.kind === 'critique-select') Object.assign(result, {
  goalId: fault === 'invalid-selection' ? 'legacy' : req.eligibleIds.at(-1),
  reason: 'Review changed behavior.', inspect: 'Trace setup.md.'
});
if (req.kind === 'critique-review') {
  if (existsSync(join(req.workspace, '.mnmx'))) throw Error('History visible inside snapshot');
  if (fault === 'mutate') writeFileSync(join(req.workspace, 'setup.md'), 'changed');
  const clean = fault === 'clean';
  Object.assign(result, {
    summary: clean ? 'Instructions are sufficient.' : 'CONFIG has no example.',
    evidence: [{path: 'setup.md', quote: fault === 'bad-quote' || (fault === 'bad-second-quote' && process.argv[2].endsWith(join('2-review', 'request.json'))) ? 'absent text' : 'Set CONFIG'}],
    gap: clean ? null : 'Missing example.', nextStep: clean ? null : 'Add an example.', readyToPlan: clean
  });
}
if (req.kind === 'critique-plan') Object.assign(result, {
  summary: 'Review complete.', plan: fault === 'clean' ? [] : [{
    action: 'Document CONFIG once.', goals: fault === 'bad-plan' ? ['legacy'] : req.reviews.map(r => r.goalId),
    rationale: 'Addresses the common gap.', verify: 'Try the example.', tradeoff: null
  }]
});
writeFileSync(req.responsePath, JSON.stringify(result));
`);
  const config = join(root, 'critique.json');
  const configure = fault => writeFileSync(config, JSON.stringify({version: 1, source: 'app', bundle: 'bundle',
    agents: {reviewer: {type: 'command', command: [process.execPath, adapter, '{request}', fault]}}}));
  configure('ok');
  const history = join(project, '.mnmx', 'critiques');
  const records = () => readdirSync(join(history, 'reviews')).sort().map(file => read(join(history, 'reviews', file)));
  return {root, project, config, configure, records, history};
}

test('CLI honors a named first goal, passes the refreshed full index, and merges actions in one plan', t => {
  const f = fixture(t);
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'critique', f.config, '--goal', 'b', '--budget', '2']));
  assert.deepEqual(result.reviewedGoals, ['b', 'c']);
  const request = read(join(result.run, '2-select/request.json'));
  assert.deepEqual(request.index.map(g => g.id), ['a', 'b', 'c']);
  assert.deepEqual(request.eligibleIds, ['a', 'c']);
  assert.equal(request.index[1].lastReview.summary, 'CONFIG has no example.');
  assert.deepEqual(f.records().map(r => r.mode), ['manual', 'model']);
  assert.equal(result.plan.length, 1);
  assert.deepEqual(result.plan[0].goals, ['b', 'c']);
  assert.deepEqual(result, read(join(result.run, 'plan.json')));
});

test('coverage spans short runs and counts successful automatic selections independently of manual reviews', async t => {
  const f = fixture(t);
  const once = goal => critique(f.config, {goal, budget: 1});
  await once('a');
  await once();
  await once();
  await once('c');
  const fifth = await once();
  assert.deepEqual(f.records().map(r => [r.goalId, r.mode]), [
    ['a', 'manual'], ['c', 'model'], ['c', 'model'], ['c', 'manual'], ['b', 'coverage'],
  ]);
  const b = read(join(fifth.run, 'project-goals.json')).find(g => g.id === 'b');
  assert.deepEqual(b.reviewCoverage[0].reasons, ['flat']);
  assert.equal(b.reviewCoverage[0].excluded, 2);
  assert.equal(b.reviewCoverage[0].attempts, 4);
  const next = await critique(f.config, {budget: 10});
  assert.equal(new Set(next.reviewedGoals).size, 3);
  assert.equal(next.reviewedGoals.length, 3);
});

test('citation failure preserves earlier reviews for coverage in the next run', async t => {
  const f = fixture(t);
  await critique(f.config, {goal: 'a', budget: 1});
  await critique(f.config, {budget: 1});
  const previousRuns = new Set(readdirSync(f.history).filter(name => name.startsWith('run-')));
  f.configure('bad-second-quote');
  await assert.rejects(critique(f.config, {budget: 2}), /evidence does not match the project snapshot/);
  const failedRuns = readdirSync(f.history).filter(name => name.startsWith('run-') && !previousRuns.has(name));
  assert.equal(failedRuns.length, 1);
  assert.equal(existsSync(join(f.history, failedRuns[0], 'plan.json')), false);
  assert.deepEqual(f.records().map(r => [r.goalId, r.mode]), [
    ['a', 'manual'], ['c', 'model'], ['c', 'model'],
  ]);
  f.configure('ok');
  const result = await critique(f.config, {budget: 1});
  assert.deepEqual(f.records().map(r => [r.goalId, r.mode]), [
    ['a', 'manual'], ['c', 'model'], ['c', 'model'], ['b', 'coverage'],
  ]);
  assert.deepEqual(result.reviewedGoals, ['b']);
  assert.deepEqual(read(join(result.run, 'plan.json')).reviewedGoals, ['b']);
});

test('no material gap can end a run early with an empty plan', async t => {
  const f = fixture(t);
  f.configure('clean');
  const result = await critique(f.config);
  assert.equal(result.reviewedGoals.length, 1);
  assert.deepEqual(result.plan, []);
  assert.equal(f.records()[0].gap, null);
});

test('a JavaScript critique catalog passes inherited policy through its worker loader', async t => {
  const f = fixture(t);
  f.configure('clean');
  const config = join(f.root,'critique.mjs');
  writeFileSync(config,`
import {goal} from ${JSON.stringify(import.meta.resolve('@mnmx/engine'))};
import {composeProjectGoals} from ${JSON.stringify(import.meta.resolve('@mnmx/engine/project'))};
const common = {owner:'role:maintainer',nextReview:{on:'release'},critique:'Does setup work?'};
const {goals,direction} = composeProjectGoals([
  {project:'.',goals:[goal({...common,id:'root.policy',statement:'Setup requires proof.',
    acceptance:{setup:'An executable check proves setup.'},measure:{demonstrated:true},hold:{max:0}})]},
  {project:'app',outcome:'app.setup',goals:[goal({...common,id:'app.setup',statement:'Setup is documented.'})]},
]);
export default {...${JSON.stringify(read(f.config))},goals,direction,outcome:'app.setup'};
`);
  const result = await critique(config);
  assert.deepEqual(result.reviewedGoals,['app.setup']);
  const review = read(join(result.run,'1-review/request.json'));
  assert.equal(review.direction[0].project,'.');
  assert.equal(review.direction[0].goal.acceptance.setup,'An executable check proves setup.');
  assert.deepEqual(review.direction[0].goal.hold,{max:0});
  assert.equal(review.projectOutcome.id,'app.setup');
  assert.deepEqual(review.goals[0].governedBy,['root.policy']);
});

test('a changed question gets fresh coverage and revision history reflects working files', async t => {
  const f = fixture(t);
  const before = await critique(f.config, {goal: 'a', budget: 1});
  const specPath = join(f.root, 'bundle', 'goals.json');
  const specs = read(specPath);
  specs[0].critique = 'What does installation require?';
  writeFileSync(specPath, JSON.stringify(specs));
  writeFileSync(join(f.project, 'setup.md'), 'Set CONFIG according to the example.');
  const after = await critique(f.config, {budget: 1});
  const row = read(join(after.run, 'index.json')).find(g => g.id === 'a');
  assert.equal(row.lastReview, null);
  assert.equal(row.critique, specs[0].critique);
  assert.notEqual(before.revision, after.revision);
});

test('Git snapshots include edits and new files while excluding ignored files, symlinks and history', t => {
  const f = fixture(t);
  execFileSync('git', ['init', '--quiet'], {cwd: f.project});
  writeFileSync(join(f.project, '.gitignore'), 'ignored\n');
  execFileSync('git', ['add', 'setup.md'], {cwd: f.project});
  writeFileSync(join(f.project, 'setup.md'), 'working copy');
  writeFileSync(join(f.project, 'new-file'), 'also visible');
  writeFileSync(join(f.project, 'ignored'), 'private');
  symlinkSync(f.config, join(f.project, 'outside'));
  const history = join(f.project, 'custom-history');
  mkdirSync(history);
  writeFileSync(join(history, 'log'), 'private');
  const snapshot = join(f.root, 'snapshot');
  mkdirSync(snapshot);
  const {files} = snapshotProject(f.project, snapshot, history);
  assert.deepEqual(Object.keys(files), ['.gitignore', 'new-file', 'setup.md']);
  assert.equal(readFileSync(join(snapshot, 'setup.md'), 'utf8'), 'working copy');
  const scoped = join(f.root,'scoped');
  mkdirSync(scoped);
  assert.deepEqual(Object.keys(snapshotProject(f.project, scoped, history, {include:['ignored','outside','custom-history']}).files), ['ignored']);
  assert.throws(() => snapshotProject(f.project, scoped, history, {include:['../critique.json']}), /project-relative/);
});

test('invalid responses and edits never publish a plan or advance incomplete reviews', async t => {
  const f = fixture(t);
  await assert.rejects(critique(f.config, {goal: 'legacy'}), /no critique question/);
  await assert.rejects(critique(f.config, {budget: 0}), /positive integer/);
  for (const [fault, pattern] of [['invalid-selection', /goalId/], ['bad-quote', /evidence/], ['mutate', /files changed/], ['bad-plan', /goals/]]) {
    f.configure(fault);
    await assert.rejects(critique(f.config, {budget: 1}), pattern);
  }
  assert.deepEqual(f.records().map(r => r.sequence), [1]);
  for (const dir of readdirSync(f.history).filter(name => name.startsWith('run-'))) {
    assert.equal(existsSync(join(f.history, dir, 'plan.json')), false);
  }
  f.configure('ok');
  assert.equal((await critique(f.config, {budget: 1})).reviewedGoals.length, 1);
});

test('recurring profile carries criterion evidence and scoped changes across reviews', t => {
  const f = fixture(t);
  const specs = read(join(f.root, 'bundle/goals.json'));
  specs[0].acceptance = {setup:'Setup works during ordinary use.'};
  writeFileSync(join(f.root, 'bundle/goals.json'), JSON.stringify(specs));
  const profiles = join(f.project, 'mnmx/profiles');
  mkdirSync(profiles, {recursive:true});
  const config = {...read(f.config), source:'../..', bundle:'../../../bundle', goal:'a', budget:1,
    scope:{include:['setup.md','Docs'], exclude:['Docs/cache']}};
  writeFileSync(join(profiles,'refinement.json'), JSON.stringify(config));
  const script = join(f.root, 'reviewer.mjs');
  writeFileSync(script, readFileSync(script,'utf8').replace("const clean = fault === 'clean';", `
    const clean = false;
    result.criteria = {setup:{demonstrated:'Instructions name CONFIG.',unverified:'Ordinary setup completion.',build:null,
      evidence:[{path:'setup.md',quote:'Set CONFIG'}]}};
  `));
  const invoke = (...args) => JSON.parse(execFileSync(process.execPath, [cli,...args], {cwd:f.project}));
  const dependencies = join(f.project, 'node_modules/@mnmx');
  mkdirSync(dependencies, {recursive:true});
  symlinkSync(fileURLToPath(new URL('../', import.meta.url)), join(dependencies, 'harness'), 'dir');
  const engine = fileURLToPath(new URL('cli.js', import.meta.resolve('@mnmx/engine')));
  const first = JSON.parse(execFileSync(process.execPath, [engine, 'review','--profile','refinement'], {cwd:f.project}));
  mkdirSync(join(f.project,'Docs/cache'), {recursive:true});
  writeFileSync(join(f.project,'Docs/cache/noise'), 'ignored');
  writeFileSync(join(f.project,'Docs/playtest.txt'), 'observed');
  const second = invoke('review','--profile','refinement');
  const req = read(join(second.run,'1-review/request.json'));
  assert.equal(req.priorCriteria.setup.revision, first.revision);
  assert.equal(req.priorCriteria.setup.unverified,'Ordinary setup completion.');
  assert.deepEqual(req.index[0].lastReview.snapshotChanges, {count:1,paths:['Docs/playtest.txt']});
  const result = invoke('evidence','a#setup');
  assert.equal(result.entries.length, 2);
  assert.equal(result.latest.revision, second.revision);
  assert.equal(result.latest.evidence[0].path, 'setup.md');
});

test('standalone critique counts Codex turns by stage and checks the threshold before planning', t => {
  const f = fixture(t);
  const executable = join(f.root, 'codex.mjs');
  writeFileSync(executable, `#!/usr/bin/env node
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
const path = process.argv[process.argv.indexOf('--output-last-message') + 1];
const {kind, requestHash} = JSON.parse(readFileSync(join(dirname(path), 'request.json')));
const responses = {
  'critique-select': {goalId:'a', reason:'First goal.', inspect:'setup.md'},
  'critique-review': {assessments:[],summary:'Clear.', evidence:[{path:'setup.md', quote:'Set CONFIG'}], gap:null, nextStep:null, readyToPlan:true},
  'critique-plan': {summary:'Complete.', plan:[], goalProposals:[],acquire:null}
};
writeFileSync(path, JSON.stringify({requestHash, ...responses[kind]}));
for (const input_tokens of [4, 6]) console.log(JSON.stringify({type:'turn.completed',
  usage:{input_tokens, cached_input_tokens:2, output_tokens:1}}));
`, {mode:0o755});
  writeFileSync(f.config, JSON.stringify({...read(f.config), agents:{reviewer:{type:'codex', executable}}}));
  const invoke = limit => JSON.parse(execFileSync(process.execPath, [cli, 'critique', f.config, '--plan-input-token-limit', limit]));
  const deferred = invoke('20');
  assert.equal(deferred.reason, 'input-token-limit');
  assert.equal(deferred.synthesis, 'deferred');
  assert.equal(deferred.reviews[0].goalId, 'a');
  assert.deepEqual(deferred, read(join(deferred.run, 'review.json')));
  assert.equal(existsSync(join(deferred.run, 'plan')), false);
  assert.deepEqual(deferred.usage.total, {inputTokens:20, cachedInputTokens:8, outputTokens:4});
  const planned = invoke('21');
  assert.deepEqual(planned.usage.stages.map(s => s.stage), ['1-select', '1-review', 'plan']);
  for (const stage of planned.usage.stages) assert.deepEqual(stage.tokens, {inputTokens:10, cachedInputTokens:4, outputTokens:2});
  assert.deepEqual(planned.usage.total, {inputTokens:30, cachedInputTokens:12, outputTokens:6});
});

test('a profile with a planning threshold preserves the review when usage is unavailable', t => {
  const f = fixture(t);
  const profiles = join(f.project, 'mnmx/profiles');
  mkdirSync(profiles, {recursive:true});
  writeFileSync(join(profiles, 'limited.json'), JSON.stringify({...read(f.config), source:'../..', bundle:'../../../bundle',
    goal:'a', budget:1, planInputTokenLimit:100}));
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'review', '--profile', 'limited'], {cwd:f.project}));
  assert.equal(result.reason, 'usage-unavailable');
  assert.equal(result.usage.total, null);
  assert.deepEqual(result.usage.stages, [{stage:'1-review', kind:'critique-review', tokens:null}]);
  assert.equal(existsSync(join(result.run, 'plan')), false);
  assert.equal(f.records().length, 1);
  writeFileSync(join(profiles, 'failing.json'), JSON.stringify({version:1, bundle:'../../../bundle', agents:{reviewer:{type:'command', command:[process.execPath, '-e', 'process.exit(1)', '{request}']}}}));
  const failed = spawnSync(process.execPath, [cli, 'review', '--profile', 'failing'], {cwd:f.project, encoding:'utf8'});
  assert.match(failed.stderr, /\nRetry with npx --no-install mnmx-harness review --profile failing\n$/);
});

test('measurements report snapshot counts and distinguish unavailable evidence', async t => {
  const f = fixture(t);
  const specs = ['week','old','absent','bad','empty'].map(name => ({goal:'a', path:name + '.json', maxAgeHours:24}));
  const config = {...read(f.config), goal:'a', budget:1, measurements:specs};
  writeFileSync(f.config, JSON.stringify(config));
  const observedAt = new Date().toISOString();
  for (const [name, overrides] of [['week',{}], ['old',{observedAt:'2020-01-01T00:00:00Z'}],
    ['bad',{denominator:5}], ['empty',{numerator:0,denominator:0}]]) {
    writeFileSync(join(f.project, name + '.json'), JSON.stringify({observedAt, numerator:17, denominator:240, ...overrides}));
  }
  const result = await critique(f.config);
  const request = read(join(result.run, '1-review/request.json'));
  assert.deepEqual(request.measurements.map(m => m.status), ['current','stale','missing','invalid','current']);
  assert.equal(result.measurements[0].denominator, 240);
  assert.equal(f.records()[0].measurements[0].observedAt, observedAt);
});

test('a failed investigation consumes its UTC daily attempt before a retry', async t => {
  const f = fixture(t);
  f.configure('bad-quote');
  writeFileSync(f.config, JSON.stringify({...read(f.config), dailyAttemptLimit:1, goal:'a'}));
  await assert.rejects(critique(f.config), /evidence does not match/);
  const result = await critique(f.config);
  assert.equal(result.reason, 'daily-attempt-limit');
  assert.equal(existsSync(join(result.run, '1-review')), false);
  assert.equal(result.used, 1);
});

test('a recurring finding retains its ID and a decided finding needs new evidence', async t => {
  const f = fixture(t);
  const config = {...read(f.config), goal:'a', budget:1, trackFindings:true};
  writeFileSync(f.config, JSON.stringify(config));
  const script = join(f.root, 'reviewer.mjs');
  writeFileSync(script, readFileSync(script, 'utf8').replace("const clean = fault === 'clean';", `
    const prior = req.priorFindings[0];
    result.priorFindingId = prior?.id ?? null;
    result.evidenceChange = prior?.decision ? 'Setup now requires a second key.' : null;
    const clean = false;
  `).replace(": 'Set CONFIG'}]", ": readFileSync(join(req.workspace, 'setup.md'), 'utf8')}]"));
  const first = await critique(f.config);
  const id = first.findings[0].id;
  assert.deepEqual(first.plan[0].findingIds, [id]);
  assert.equal((await critique(f.config)).findings[0].id, id);
  const decision = {status:'deferred', reason:'Wait for setup to change.'};
  writeFileSync(f.config, JSON.stringify({...config, findingDecisions:{[id]:decision}}));
  await assert.rejects(critique(f.config), /changed cited evidence/);
  writeFileSync(join(f.project, 'setup.md'), 'Set CONFIG and SECOND_KEY before running setup.');
  const next = await critique(f.config);
  assert.equal(next.findings[0].id, id);
  assert.deepEqual(next.findings[0].decision, decision);
  assert.match(next.findings[0].evidenceChange, /second key/);
});

test('overlapping callers share one daily slot and earlier days do not count', async t => {
  const f = fixture(t);
  writeFileSync(f.config, JSON.stringify({...read(f.config), goal:'a', budget:1, dailyAttemptLimit:1}));
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const previous = join(f.history, 'attempts', yesterday);
  mkdirSync(previous, {recursive:true});
  writeFileSync(join(previous, '1.json'), '{}');
  const calls = await Promise.allSettled([critique(f.config), critique(f.config)]);
  assert.equal(calls.filter(c => c.status === 'fulfilled' && c.value.plan).length, 1);
  for (const c of calls) {
    if (c.status === 'rejected') assert.match(c.reason.message, /already locked/);
    else if (!c.value.plan) assert.equal(c.value.reason, 'daily-attempt-limit');
  }
  assert.equal((await critique(f.config)).reason, 'daily-attempt-limit');
  assert.equal(f.records().length, 1);
});

test('job inventory attributes a real profile invocation and shows a silent heartbeat', t=>{
  const f = fixture(t);
  const profiles = join(f.project,'mnmx/profiles');
  mkdirSync(profiles,{recursive:true});
  writeFileSync(join(profiles,'review.json'),JSON.stringify({...read(f.config),source:'../..',bundle:'../../../bundle',goal:'a',budget:1}));
  writeFileSync(join(f.project,'mnmx/jobs.json'),JSON.stringify({jobs:[
    {id:'supervisor',profile:'review',intervalMs:3600000},{id:'heartbeat',profile:'review'}]}));
  const invoke = (...args)=>JSON.parse(execFileSync(process.execPath,[cli,'jobs',...args],{cwd:f.project}));
  assert.deepEqual(invoke().jobs.map(j=>j.status),['never-observed','never-observed']);
  const result = invoke('run','supervisor');
  const [active,silent] = invoke().jobs;
  assert.equal(active.run,result.run);
  assert.equal(active.lastVerdict,'planned');
  assert.ok(active.nextEligibleAt>active.lastInvocation);
  assert.equal(silent.lastInvocation,null);
});

for (const missingWindow of [false,true]) test(
  'the next review can cite a delivery with ' + (missingWindow ? 'coordinator-confirmed' : 'planner-supplied') + ' dates', async t=>{
  const f = fixture(t);
  const config = {...read(f.config),goal:'a',budget:1,claimPlans:true};
  writeFileSync(f.config,JSON.stringify(config));
  const script = join(f.root,'reviewer.mjs');
  writeFileSync(script,readFileSync(script,'utf8').replace('writeFileSync(req.responsePath',`
    const capture = Object.values(req.captures ?? {})[0];
    if (req.kind==='critique-review') {
      result.assessments=[{claim:'Public before cutoff',status:'unknown',basis:'No release timestamp',evidence:[]}];
      if (capture) result.evidence=[{artifactId:capture.id,observation:'Hourly rows'}];
    }
    if (req.kind==='critique-plan') {
      result.acquire=capture ? null : {source:'forecast',allowance:0,...${missingWindow ? "{windowNeeded:'From opening census to the final matched step'}" : "{start:'2026-01-01',end:'2026-01-02'}"}};
      if (!capture) result.plan=[];
      else Object.assign(result.plan[0],{contract:'Race',claim:'Five hourly rows',evidenceIds:[capture.id]});
    }
    writeFileSync(req.responsePath`));
  const first = await critique(f.config);
  const planRequest = read(join(first.run,'plan/request.json'));
  assert.match(planRequest.instruction,/copy each evidenceIds entry verbatim/);
  assert.match(planRequest.instruction,/source:setup\.md/);
  assert.deepEqual(read(planRequest.artifactManifest).map(row => row.id),['source:setup.md']);
  let request = first.captureRequest;
  if (missingWindow) {
    assert.equal(first.status,'awaiting-capture-window');
    assert.equal(request,undefined);
    const invoke = (...args)=>JSON.parse(execFileSync(process.execPath,[cli,'loop',...args],{stdio:['ignore','pipe','pipe']}));
    const diagnosis = invoke('doctor','--run',first.run);
    const file = join(f.root,'window.json');
    const correct = (fields={})=>{
      writeFileSync(file,JSON.stringify({...diagnosis.correction,start:'2026-01-01',end:'2026-01-02',...fields}));
      return invoke('request-data',first.run,'--from',file);
    };
    for (const invalid of [{token:'other'},{allowance:1},{start:'after the census'},{end:'2025-12-31'}]) {
      assert.throws(()=>correct(invalid));
      assert.equal(existsSync(join(first.run,'capture-request.json')),false);
    }
    request = correct().request;
    assert.deepEqual(correct().request,request);
    assert.throws(()=>correct({end:'2026-01-03'}),/Conflicting/);
    assert.equal(read(join(first.run,'receipt.json')).status,'awaiting-capture-window');
  } else assert.equal(first.status,'awaiting-capture');
  const delivery = join(f.root,'delivery.json');
  writeFileSync(delivery,JSON.stringify({requestId:request.id,source:'forecast',fetchedAt:'2026-02-01T00:00:00Z',requestsUsed:0,usageReceipt:'retained-only'}));
  const delivered = JSON.parse(execFileSync(process.execPath,[cli,'loop','supply-data',first.run,'--from',delivery,'--file',join(f.project,'setup.md')]));
  const second = await critique(f.config);
  assert.deepEqual(second.plan[0].evidenceIds,[delivered.id]);
  assert.equal(second.receipt.claims[0].status,'unknown');
  assert.equal(f.records().at(-1).evidence[0].sha256,delivered.sha256);
});

test('job filters restrict review eligibility while every project outcome stays visible', t => {
  const f = fixture(t);
  const file = join(f.root,'bundle','goals.json');
  const goals = read(file);
  Object.assign(goals[0],{acceptance:{survey:'Check coverage'},applicability:{survey:{kind:'survey'}}});
  writeFileSync(file,JSON.stringify(goals));
  writeFileSync(f.config,JSON.stringify({...read(f.config),job:{kind:'reference'}}));
  const result = JSON.parse(execFileSync(process.execPath,[cli,'critique',f.config,'--budget','1']));
  const choice = read(join(result.run,'1-select/request.json'));
  assert.deepEqual(choice.eligibleIds,['b','c']);
  assert.deepEqual(choice.projectGoals.map(g=>g.id),['a','b','c','legacy']);
  assert.deepEqual(read(choice.goalCatalog)[0].acceptance,{survey:'Check coverage'});
});

for (const fixed of [true,false]) test('one strict plan correction, valid = '+fixed, async t => {
  const f = fixture(t);
  writeFileSync(f.config,JSON.stringify({...read(f.config),goal:'a',budget:1,claimPlans:true}));
  const script = join(f.root,'reviewer.mjs');
  writeFileSync(script,readFileSync(script,'utf8').replace('writeFileSync(req.responsePath',`
    if (req.kind==='critique-review') result.assessments=[];
    if (req.kind==='critique-plan') {
      result.acquire=null;
      Object.assign(result.plan[0],{contract:'Setup',claim:'Documented',evidenceIds:[
        req.correction && ${fixed} ? 'source:setup.md' : 'source:missing/setup.md']});
    }
    writeFileSync(req.responsePath`));
  if (!fixed) {
    await assert.rejects(critique(f.config),/not a registered artifact/);
    return;
  }
  const result = await critique(f.config);
  assert.deepEqual(result.plan[0].evidenceIds,['source:setup.md']);
  const original = read(join(result.run,'plan/response.json'));
  const retry = read(join(result.run,'plan-correction/request.json'));
  assert.deepEqual(original.plan,retry.correction.rejected.plan);
  assert.match(retry.correction.error,/not a registered artifact/);
});

test('a folded excerpt retains the exact source span without changing the submitted review', async t => {
  const f = fixture(t);
  writeFileSync(join(f.project, 'setup.md'), 'Use Ω. Set\r\n  CONFIG before setup.');
  const result = await critique(f.config, {goal:'a', budget:1});
  const [citation] = f.records()[0].evidence;
  assert.equal(citation.quote, 'Set\r\n  CONFIG');
  assert.equal(citation.recovery.submitted, 'Set CONFIG');
  assert.equal(citation.recovery.start, 7);
  assert.equal(citation.recovery.end, 20);
  assert.match(citation.recovery.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(read(join(result.run, '1-review/response.json')).evidence, [{path:'setup.md', quote:'Set CONFIG'}]);
});
