import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, delimiter} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {maintainProjectGoals} from '@mnmx/engine/stdlib';
import {read} from '../src/storage.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'mnmx-loop-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const project = join(root, 'app'), bin = join(root, 'bin');
  mkdirSync(project);
  mkdirSync(bin);
  writeFileSync(join(project, 'value.txt'), '0');
  writeFileSync(join(project, 'notes.txt'), 'user edits');
  const executable = join(bin, 'codex');
  writeFileSync(executable, `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const req = process.argv[2] === 'exec'
  ? JSON.parse(fs.readFileSync(0, 'utf8').trimEnd().split('\\n').at(-1))
  : JSON.parse(fs.readFileSync(process.argv[2]));
const file = path.join(req.workspace, 'value.txt');
const value = Number(fs.readFileSync(file, 'utf8'));
const env = process.env;
const result = {requestHash: req.requestHash};
if (req.kind === 'critique-select') Object.assign(result, {goalId: req.eligibleIds[0], reason: 'Inspect value.', inspect: 'Read value.txt.'});
if (req.kind === 'critique-review') Object.assign(result, {summary: 'Value is ' + value, evidence: [{path: 'value.txt', quote: String(value)}],
  gap: value < 2 ? 'Needs an increment' : null, nextStep: value < 2 ? 'Increment value' : null, readyToPlan: true});
if (req.kind === 'critique-review' && Object.keys(req.goal.acceptance).length) result.criteria = Object.fromEntries(
  Object.keys(req.goal.acceptance).map(id => [id, {demonstrated:null, unverified:'Needs independent verification.', build:null, evidence:[]}]));
if (req.kind === 'critique-plan') Object.assign(result, {summary: 'Value plan', goalProposals: [], plan: value >= 2 ? [] : [
  {action: 'Increment from ' + value, goals: [req.reviews[0].goalId], rationale: 'Incremental change', verify: 'Read value again', tradeoff: null},
  {action: 'Change notes', goals: [req.reviews[0].goalId], rationale: 'Later', verify: 'Check notes', tradeoff: null}
]});
if (req.kind === 'critique-plan' && (['legacy-proposal', 'mixed-proposal'].includes(env.LOOP_FIXTURE_MODE) ||
    (env.LOOP_FIXTURE_MODE === 'accept-goal' && req.reviews[0].goalId === 'goals.maintain'))) {
  const proposal = {action: 'Revise the counting goal', goals: [req.reviews[0].goalId],
    rationale: 'Missing boundary case', verify: 'Review the proposed criterion', tradeoff: null};
  if (env.LOOP_FIXTURE_MODE === 'legacy-proposal') {
    result.plan = [proposal];
    delete result.goalProposals;
  } else {
    result.goalProposals = [proposal];
    if (env.LOOP_FIXTURE_MODE === 'accept-goal') result.plan = [];
  }
}
if (req.kind === 'critique-goal-decision') {
  const accept = env.LOOP_FIXTURE_MODE === 'accept-goal';
  Object.assign(result, {proposalIndex: accept ? 0 : null, affectedGoalIds: accept ? ['count'] : [],
    reason: accept ? 'The missing counting boundary changes acceptance.' : 'The current criteria suffice.'});
}
if (req.kind === 'critique-implement') {
  const repair = Boolean(req.previousFailure);
  if (req.goalDecision || env.LOOP_FIXTURE_MODE === 'unplanned-goal') {
    const goalsFile = path.join(req.workspace, 'goals/goals.json');
    const goals = JSON.parse(fs.readFileSync(goalsFile));
    goals.find(g => g.id === 'count').statement = 'Count includes zero.';
    fs.writeFileSync(goalsFile, JSON.stringify(goals));
  }
  if (!req.goalDecision && !repair && req.action.action !== 'Increment from ' + value) throw Error('Stale action');
  if (process.argv[2] === 'exec' && !process.argv.includes('workspace-write')) throw Error('Read-only builder');
  if (!req.goalDecision && !repair && env.LOOP_FIXTURE_MODE !== 'noop') fs.writeFileSync(file, String(value + 1));
  if (repair && env.LOOP_FIXTURE_MODE === 'repair-check' && req.previousFailure.check?.stderrTail.includes('missing receipt'))
    fs.writeFileSync(path.join(req.workspace, 'receipt.txt'), String(value));
  const failed = env.LOOP_FIXTURE_MODE === 'blocked' || (env.LOOP_FIXTURE_MODE === 'repair-self' && !repair);
  Object.assign(result, {summary: 'Updated the value.', verified: !failed, verification: failed ? 'Value assertion failed' : 'Read value again'});
}
if (req.kind === 'critique-review' && process.argv[2] === 'exec') result.assessments=[];
if (req.kind === 'critique-plan' && process.argv[2] === 'exec') {
  result.acquire = null;
  for (const action of [...result.plan,...(result.goalProposals ?? [])]) Object.assign(action,{contract:'counter',claim:'Value increments',evidenceIds:['source:value.txt']});
}
fs.writeFileSync(req.responsePath, JSON.stringify(result));`, {mode: 0o755});
  const run = (args, mode = '') => spawnSync(process.execPath, [cli, 'loop', ...args], {cwd: project, encoding: 'utf8',
    env: {...process.env, PATH: bin + delimiter + process.env.PATH, LOOP_FIXTURE_MODE: mode}});
  return {project, run, executable};
}

test('from a bare project, each turn reviews the previous edit, implements one action and respects N', t => {
  const {project, run} = fixture(t);
  const result = run(['--turns', '3']);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.turns.map(t => t.status), ['implemented', 'implemented', 'no-action']);
  assert.deepEqual(report.turns.slice(0, 2).map(t => t.action.action), ['Increment from 0', 'Increment from 1']);
  assert.deepEqual(report.turns[0].changed, ['value.txt']);
  assert.deepEqual(report.turns[0].reviewedGoals, ['project.behavior']);
  assert.equal(readFileSync(join(project, 'value.txt'), 'utf8'), '2');
  assert.equal(readFileSync(join(project, 'notes.txt'), 'utf8'), 'user edits');
  assert.deepEqual(read(join(report.run, 'result.json')), report);
});

test('a maintenance plan from a legacy reviewer becomes a proposal and skips the builder', t => {
  const {project, run, executable} = fixture(t);
  mkdirSync(join(project, 'goals'));
  const definition = JSON.stringify([{...maintainProjectGoals(), owner: 'role:maintainer', nextReview: {on: 'change'}}]);
  const file = join(project, 'goals/goals.json');
  writeFileSync(file, definition);
  const reviewer = {type: 'command', command: [process.execPath, executable, '{request}']};
  writeFileSync(join(project, 'critique.json'), JSON.stringify({version: 1, bundle: 'goals', agents: {reviewer}}));
  const result = run(['--goal', 'goals.maintain', '--turns', '1'], 'legacy-proposal');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const [turn] = JSON.parse(result.stdout).turns;
  assert.equal(turn.status, 'proposed');
  assert.equal(turn.goalDecision.proposalIndex, null);
  assert.deepEqual(turn.goalProposals.map(p => p.action), ['Revise the counting goal']);
  assert.deepEqual(read(join(turn.critique, 'plan.json')).plan, []);
  assert.equal(existsSync(join(turn.critique, 'implementation')), false);
  assert.equal(readFileSync(file, 'utf8'), definition);
});

test('only an accepted loop proposal may change the declared goals', t => {
  const {project, run} = fixture(t);
  mkdirSync(join(project, 'goals'));
  const specs = [maintainProjectGoals(), {id: 'count', statement: 'Count items.', critique: 'Is the count correct?'}]
    .map(g => ({...g, owner: 'role:maintainer', nextReview: {on: 'change'}}));
  const file = join(project, 'goals/goals.json');
  writeFileSync(file, JSON.stringify(specs));
  const accepted = run(['--goal', 'goals.maintain', '--budget', '1', '--turns', '2'], 'accept-goal');
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  const [revision, next] = JSON.parse(accepted.stdout).turns;
  assert.equal(revision.status, 'implemented');
  assert.deepEqual(revision.goalDecision.affectedGoalIds, ['count']);
  assert.deepEqual(revision.action, revision.goalProposals[revision.goalDecision.proposalIndex]);
  assert.deepEqual(revision.changed, ['goals/goals.json']);
  assert.equal(read(join(next.critique, 'index.json')).find(g => g.id === 'count').statement, 'Count includes zero.');

  writeFileSync(file, JSON.stringify(specs));
  const ordinary = run(['--goal', 'count', '--budget', '1', '--turns', '1', '--max-repairs', '0'], 'unplanned-goal');
  assert.equal(ordinary.status, 1, ordinary.stdout + ordinary.stderr);
  const [blocked] = JSON.parse(ordinary.stdout).turns;
  assert.equal(blocked.status, 'blocked');
  assert.match(blocked.reason, /outside the accepted change: count/);
});

test('a reviewer can suggest goal changes alongside independent implementation work', t => {
  const {project, run} = fixture(t);
  const result = run(['--turns', '1'], 'mixed-proposal');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const [turn] = JSON.parse(result.stdout).turns;
  assert.equal(turn.status, 'implemented');
  assert.equal(turn.goalProposals[0].action, 'Revise the counting goal');
  assert.deepEqual(turn.goalProposals[0].goals, ['project.behavior']);
  assert.equal(read(join(turn.critique, 'implementation/request.json')).action.action, 'Increment from 0');
  assert.equal(readFileSync(join(project, 'value.txt'), 'utf8'), '1');
});

test('discovers project goals, honors a named goal, and stops on failed project verification', t => {
  const {project, run, executable} = fixture(t);
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify([{id: 'count', statement: 'Counts increase.',
    owner: 'role:maintainer', nextReview: {on: 'change'}, critique: 'Where does counting stop?'}]));
  const adapter = {type: 'command', command: [process.execPath, executable, '{request}']};
  writeFileSync(join(project, 'critique.json'), JSON.stringify({version: 1, bundle: 'goals', agents: {reviewer: adapter, builder: adapter},
    loopCheck: [process.execPath, '-e', 'process.exit(3)']}));
  const result = run(['--turns', '4', '--goal', 'count']);
  assert.equal(result.status, 1, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.turns.length, 1);
  const [turn] = report.turns;
  assert.equal(turn.status, 'blocked');
  assert.deepEqual(turn.reviewedGoals, ['count']);
  assert.deepEqual(turn.changed, ['value.txt']);
  assert.match(turn.reason, /Process failed: 3/);
  assert.equal(turn.attempts, 3);
  assert.equal(read(join(turn.critique, 'implementation/check/exit.json')).code, 3);
  assert.equal(read(join(turn.critique, 'implementation/repair-2/check/exit.json')).code, 3);
});

test('builder verification failure is repaired within the turn before the next critique', t => {
  const {run} = fixture(t);
  const result = run(['--turns', '2'], 'repair-self');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const {turns} = JSON.parse(result.stdout);
  assert.deepEqual(turns.map(turn => [turn.attempts, turn.action.action]), [[2, 'Increment from 0'], [2, 'Increment from 1']]);
  const repair = read(join(turns[0].critique, 'implementation/repair-1/request.json'));
  assert.deepEqual(repair.action, turns[0].action);
  assert.equal(repair.previousFailure.verification, 'Value assertion failed');
  assert.deepEqual(repair.previousFailure.changed, ['value.txt']);
});

test('failed project check feeds its diagnostics into repair and passes on rerun', t => {
  const {project, run, executable} = fixture(t);
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify([{id: 'count', statement: 'Counts increase.',
    owner: 'role:maintainer', nextReview: {on: 'change'}, critique: 'Where does counting stop?'}]));
  const adapter = {type: 'command', command: [process.execPath, executable, '{request}']};
  writeFileSync(join(project, 'critique.json'), JSON.stringify({version: 1, bundle: 'goals', maxRepairs: 0,
    agents: {reviewer: adapter, builder: adapter}, loopCheck: [process.execPath, '-e',
      "if (!require('node:fs').existsSync('receipt.txt')) { console.error('missing receipt'); process.exit(1); }"]}));
  const first = run(['--turns', '1'], 'repair-check');
  assert.equal(first.status, 1);
  assert.equal(JSON.parse(first.stdout).turns[0].attempts, 1);
  const next = run(['--turns', '1', '--max-repairs', '1'], 'repair-check');
  assert.equal(next.status, 0, next.stdout + next.stderr);
  const [turn] = JSON.parse(next.stdout).turns;
  const dir = join(turn.critique, 'implementation');
  assert.equal(turn.attempts, 2);
  assert.equal(read(join(dir, 'check/exit.json')).code, 1);
  assert.equal(read(join(dir, 'repair-1/check/exit.json')).code, 0);
  assert.equal(readFileSync(join(project, 'receipt.txt'), 'utf8'), '2');
});

test('rejects invalid turn limits before starting, and stops on blocked verification or a no-op', t => {
  const {project, run} = fixture(t);
  for (const args of [[], ['--turns', '0'], ['--turns', '1.5']]) assert.equal(run(args).status, 2);
  assert.equal(run(['--turns', '1', '--max-repairs', '-1']).status, 2);
  assert(!existsSync(join(project, '.mnmx')));
  for (const mode of ['blocked', 'noop']) {
    const result = run(['--turns', '3'], mode);
    assert.equal(result.status, 1, result.stderr);
    const {turns} = JSON.parse(result.stdout);
    assert.equal(turns.length, 1);
    assert.equal(turns[0].status, 'blocked');
    assert.equal(turns[0].attempts, mode === 'blocked' ? 3 : 1);
  }
});

test('session reservations cap an autonomous turn before the builder launches', t => {
  const {project,run} = fixture(t);
  writeFileSync(join(project,'goals.json'),JSON.stringify([{id:'count',statement:'Count',owner:'role:maintainer',critique:'Check count.',nextReview:{on:'change'}}]));
  const reserve = join(project,'reserve.mjs');
  writeFileSync(reserve,"console.log(JSON.stringify({allowed:true}))");
  writeFileSync(join(project,'critique.json'),JSON.stringify({version:1,bundle:'.',limits:{sessions:2,reserve:['{node}',reserve,'{request}']}}));
  const result = run(['--goal','count','--turns','1']);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status,'blocked');
  assert.match(report.turns[0].reason,/session limit.*critique-implement/);
  assert.equal(readFileSync(join(project,'value.txt'),'utf8'),'0');
  const series = spawnSync(process.execPath,[cli,'loop','series',report.run],{encoding:'utf8'});
  assert.equal(JSON.parse(series.stdout).totals.blocked,1);
});

test('recheck records corrected verifier evidence even after the working project changes',t=>{
  const {project,run} = fixture(t);
  writeFileSync(join(project,'goals.json'),JSON.stringify([{id:'count',statement:'Count',owner:'role:maintainer',critique:'Check count.',nextReview:{on:'change'}}]));
  writeFileSync(join(project,'critique.json'),JSON.stringify({version:1,bundle:'.',maxRepairs:0,verifierEnv:{PACING:'live'},
    loopCheck:['{node}','-e',"process.exit(Number(require('fs').readFileSync('value.txt','utf8') !== '1' || process.env.PACING !== 'isolated'))"]}));
  const original = JSON.parse(run(['--goal','count','--turns','1']).stdout);
  assert.equal(original.status,'blocked');
  assert.equal(original.turns[0].receipt.independentTest.exitCode,1);
  writeFileSync(join(project,'value.txt'),'99');
  const env = join(project,'verifier-env.json');
  writeFileSync(env,JSON.stringify({PACING:'isolated'}));
  const result = spawnSync(process.execPath,[cli,'recheck',original.run,'--env',env],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const verdict = JSON.parse(result.stdout);
  assert.equal(verdict.status,'verified');
  assert.equal(verdict.candidateDigest,original.turns[0].receipt.candidateDigest);
  assert.equal(read(join(original.run,'receipt.json')).latestVerification,'verified');
  assert.equal(readFileSync(join(project,'value.txt'),'utf8'),'99');
});
