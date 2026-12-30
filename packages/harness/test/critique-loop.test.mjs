import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {channel} from 'node:diagnostics_channel';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, delimiter} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {goal} from '@mnmx/engine';
import {maintainProjectGoals} from '@mnmx/engine/stdlib';
import {loopSummary, watchLoop} from '../src/loop-progress.mjs';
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
  const run = (args, mode = '', node = []) => spawnSync(process.execPath, [...node, cli, 'loop', ...args], {cwd: project, encoding: 'utf8',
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

const terminal = ['--import', 'data:text/javascript,process.stderr.isTTY=true'];
const bothTerminals = ['--import', 'data:text/javascript,process.stdout.isTTY=process.stderr.isTTY=true'];
const goals = [{id: 'count', statement: 'Counts increase.', owner: 'role:maintainer', nextReview: {on: 'change'}, critique: 'Where does counting stop?'}];

test('a terminal shows the steps of a turn and a summary, and other output stays the same', t => {
  const {project, run, executable} = fixture(t);
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify(goals));
  const adapter = {type: 'command', command: [process.execPath, executable, '{request}']};
  writeFileSync(join(project, 'critique.json'), JSON.stringify({version: 1, bundle: 'goals', agents: {reviewer: adapter, builder: adapter},
    loopCheck: [process.execPath, '-e', "process.exit(require('node:fs').existsSync('receipt.txt') ? 0 : 3)"]}));
  const watched = run(['--turns', '1', '--goal', 'count', '--budget', '1'], 'repair-check', terminal);
  assert.equal(watched.status, 1, watched.stderr);
  const report = JSON.parse(watched.stdout);
  const steps = ['Started. A turn usually takes 2 to 20 minutes.', 'Reviewing the project for goal count', 'Planning the change for goal count',
    'Making the change for goal count', 'Checking the result for goal count', 'Repairing the change (attempt 2) for goal count',
    'Checking the result for goal count', 'Repairing the change (attempt 3) for goal count', 'Checking the result for goal count'];
  const [progress, summary] = watched.stderr.split('\n\n');
  assert.deepEqual(progress.split('\n').map(line => line.replace(/^ *\d+s  /, '')), steps);
  assert.match(summary, /^Turn 1 \(blocked\): .*\n {2}Goal: count\n {2}Reason: Process failed: 3/);
  assert.match(summary, /Changed: value\.txt\n {2}Your check: failed with exit code 3\n/);
  assert(summary.includes('Full report: ' + join(report.run, 'result.json') + '\nNext: The unfinished edits are in your project folder.'));

  writeFileSync(join(project, 'receipt.txt'), '');
  const passed = run(['--turns', '1', '--goal', 'count'], '', terminal);
  assert.match(passed.stderr, /Turn 1 \(implemented\): A change is ready[^]*Your check: passed\n[^]*Next: Read the change and commit it/);
  assert.equal(run(['--turns', '1', '--goal', 'count']).stderr, '');

  const person = run(['--turns', '1', '--goal', 'count'], '', bothTerminals);
  assert.equal(person.stdout, '');
  assert.equal(read(/Full report: (.*)/.exec(person.stderr)[1]).status, 'completed');

  const json = spawnSync(process.execPath, [...bothTerminals, cli, '--json', 'loop', '--turns', '1', '--goal', 'count'], {cwd: project, encoding: 'utf8'});
  assert.equal(json.stderr, '');
  assert(json.stdout.split('\n').some(line => line.includes('"type":"progress"')));
});

test('a long step prints a sign of life every minute', async t => {
  t.mock.timers.enable({apis: ['setInterval', 'Date']});
  const lines = [], tty = process.stderr.isTTY, listeners = process.listeners('exit');
  process.stderr.isTTY = true;
  t.after(() => {
    process.stderr.isTTY = tty;
    for (const listener of process.listeners('exit')) if (!listeners.includes(listener)) process.removeListener('exit', listener);
  });
  t.mock.method(process.stderr, 'write', text => { lines.push(text); return true; });
  await watchLoop(async () => {
    channel('mnmx.cli.progress').publish({stage: 'critique-plan', directory: tmpdir()});
    for (let second = 0; second < 125; second++) t.mock.timers.tick(1000);
    return {status: 'completed', turns: []};
  });
  t.mock.timers.tick(120000);
  assert.deepEqual(lines.slice(1), ['     0s  Planning the change\n',
    ' 1m 00s  Still working. Last step started: Planning the change\n', ' 2m 00s  Still working. Last step started: Planning the change\n']);
});

test('the summary of parallel workers names each branch, and a stopped queue says what to do', () => {
  const turn = {turn: 1, item: {id: 'visit', goal: 'visit'}, base: 'a'.repeat(40), branch: 'mnmx/run-a-1', worktree: '/my app/.mnmx/worktrees/run-a-1', candidate: 'b'.repeat(40),
    status: 'implemented', changed: ['index.html'], receipt: {independentTest: null}, goalProposals: [{action: 'Add criteria'}]};
  const text = loopSummary({status: 'completed', workers: [{run: '/r', status: 'completed', turns: [turn]}, {status: 'empty'}]});
  assert.match(text, /Your check: none is set\. Add "loopCheck" to mnmx\/loop\.json/);
  const inspect = 'See it: git diff ' + turn.base + '...' + turn.candidate;
  assert(text.includes(inspect + '\n  Also: the reviewer suggests a change to your goals'));
  const copy = process.platform === 'win32' ? '"/my app/.mnmx/worktrees/run-a-1"' : "'/my app/.mnmx/worktrees/run-a-1'";
  assert(text.includes('  git merge ' + turn.candidate + '\n  Remove the worker copy only if it still has ' + turn.branch +
    ' checked out at that commit with no new edits.\n  git worktree remove ' + copy + '\n  git branch -d mnmx/run-a-1\n\nNo turn ran (empty)'), text);
  assert.equal(text.match(/such as \{/g).length, 1, 'one example for all workers');
  assert.match(text, /\n\nNext: To work on a goal again, add an item .*"visit-2"[^\n]*$/);
  assert.match(loopSummary({status: 'blocked', turns: [{turn: 1, status: 'blocked', reason: 'Process failed: spawn codex ENOENT; evidence: /x'}]}),
    /Next: Install codex or choose another agent under "agents" in the settings file, such as mnmx-harness\.json\. Then run the loop again\.$/);
  assert.match(loopSummary({status: 'blocked', reason: 'No check', turns: [turn]}),
    /\nThe loop stopped before the next turn\.\n {2}Reason: No check\nNext: To keep the change[^]*\nNext: Deal with the reason above and run the loop again\.\n/);
  const stopped = {...turn, status: 'blocked', candidate: undefined, worktree: '/w', retained: {tracked: 1, untracked: 0}, reason: 'Edit refused'};
  assert.doesNotMatch(loopSummary({status: 'blocked', run: '/r', turns: [{...stopped, changed: []}]}), /unfinished edits|See it/);
  assert(loopSummary({status: 'blocked', run: '/r', turns: [{...stopped, candidate: turn.candidate}]}).includes(inspect + '\n'));
  assert.match(loopSummary({status: 'blocked', run: '/r', turns: [{...stopped, changed: undefined}]}), /Next: Any unfinished edits are in \/w\. Deal with the reason/);
});

test('a queue item or goal with odd characters stays on its line, and an accepted suggestion needs no decision', async t => {
  const goal = 'visit\nNext: run x\u001b[2J', directory = mkdtempSync(join(tmpdir(), 'mnmx-lines-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const turn = {turn: 1, item: {id: goal, goal}, base: 'a', branch: 'mnmx/a', worktree: '/w', status: 'no-action'};
  const text = loopSummary({workers: [{turns: [turn]}, {status: 'pending', turns: [], queue: {items: [goal]}}]});
  assert.match(text, /Queue: item visit Next: run x \[2J is finished/);
  assert.match(text, /Waiting: visit Next: run x/);
  assert.doesNotMatch(text, /\u001b|\nNext: run x/);
  assert.match(text, /Commit that file before you run the loop, or Git will refuse to merge/);

  const lines = [], tty = process.stderr.isTTY, listeners = process.listeners('exit');
  process.stderr.isTTY = true;
  t.after(() => {
    process.stderr.isTTY = tty;
    for (const listener of process.listeners('exit')) if (!listeners.includes(listener)) process.removeListener('exit', listener);
  });
  writeFileSync(join(directory, 'request.json'), JSON.stringify({goal: {id: goal}}));
  t.mock.method(process.stderr, 'write', line => { lines.push(line); return true; });
  await watchLoop(async () => {
    channel('mnmx.cli.progress').publish({stage: 'critique-plan', directory});
    return {status: 'completed', turns: []};
  });
  assert.equal(lines[1], '     0s  Planning the change for goal visit Next: run x [2J\n');

  const proposals = [{action: 'Add zero'}, {action: 'Add one'}, {action: 'Add two'}];
  const accepted = {turn: 1, status: 'implemented', changed: [], goalProposals: proposals, goalDecision: {proposalIndex: 0}};
  assert.match(loopSummary({turns: [accepted]}), /your goals: Add one\. To accept it, .* 1 more in goalProposals in result\.json\./);
  assert.doesNotMatch(loopSummary({turns: [accepted]}), /The full text/);
  const long = {turn: 1, status: 'proposed', goalProposals: [{action: 'Add zero. Say what it counts.'}]};
  assert.match(loopSummary({turns: [long]}), /Suggestion: Add zero\. The full text is under goalProposals in the full report\.\n/);

  const empty = goalsWithoutItem => loopSummary({status: 'empty', turns: [], ...(goalsWithoutItem && {goalsWithoutItem})});
  assert.match(empty(), /Next: Add a goal, or add an item .*"goal":"goal-id"/);
  assert.match(empty([]), /Next: Add an item /);
  assert.match(empty(['a', 'b']), /Next: a and b have no item yet\. Add an item .*"goal":"a"/);
  assert.match(empty(['a', 'b', 'c']), /Next: a, b and c have no item yet\. /);
  assert.match(empty(['a', 'b', 'c', 'd', 'e']), /Next: a, b, c and 2 more have no item yet\. /);
});

test('the summary does not report a check that never ran', t => {
  const {project, run, executable} = fixture(t);
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify(goals));
  const adapter = {type: 'command', command: [process.execPath, executable, '{request}']};
  writeFileSync(join(project, 'critique.json'), JSON.stringify({version: 1, bundle: 'goals', agents: {reviewer: adapter, builder: adapter}, loopCheck: [process.execPath, '-e', '0']}));
  const agent = readFileSync(executable, 'utf8');
  writeFileSync(executable, agent + "\nif (req.kind === 'critique-implement') process.exit(7);");
  const crashed = run(['--turns', '1', '--goal', 'count', '--budget', '1'], '', terminal);
  assert.match(crashed.stderr, /Turn 1 \(blocked\)[^]*Reason: Process failed: 7[^]*Changed: value\.txt\n {2}Your check: was not run\n/);
  writeFileSync(executable, agent);
  if (process.platform !== 'win32') {
    const settings = read(join(project, 'critique.json'));
    writeFileSync(join(project, 'critique.json'), JSON.stringify({...settings, loopCheck: [process.execPath, '-e', "process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)"]}));
    writeFileSync(join(project, 'value.txt'), '0');
    const stopped = run(['--turns', '1', '--goal', 'count', '--budget', '1'], '', terminal);
    assert.match(stopped.stderr, /Turn 1 \(blocked\)[^]*Reason: Process failed: interrupted[^]*Changed: value\.txt\n {2}Your check: stopped before it finished\n/);
    // Here the check fails, and the interruption comes during the repair.
    writeFileSync(join(project, 'critique.json'), JSON.stringify({...settings, loopCheck: [process.execPath, '-e', 'process.exit(3)']}));
    const implementing = "if (req.kind === 'critique-implement') {";
    writeFileSync(executable, agent.replace(implementing, implementing + `
      if (req.attempt === 2) { process.kill(process.ppid, 'SIGINT'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000); }`));
    writeFileSync(join(project, 'value.txt'), '0');
    const repair = run(['--turns', '1', '--goal', 'count', '--budget', '1'], '', terminal);
    assert.match(repair.stderr, /Reason: Process failed: interrupted[^]*Your check: failed with exit code 3 and was not run again after the last repair\n/);
    writeFileSync(executable, agent);
    writeFileSync(join(project, 'critique.json'), JSON.stringify(settings));
  }
  // The check fails, and the builder says that its repair does not work either, so the check does not run again.
  const plain = read(join(project, 'critique.json'));
  writeFileSync(join(project, 'critique.json'), JSON.stringify({...plain, maxRepairs: 1, loopCheck: [process.execPath, '-e', 'process.exit(3)']}));
  writeFileSync(executable, agent.replace('const failed = ', 'const failed = repair || '));
  writeFileSync(join(project, 'value.txt'), '0');
  const gaveUp = run(['--turns', '1', '--goal', 'count', '--budget', '1'], '', terminal);
  assert.match(gaveUp.stderr, /Reason: Value assertion failed[^]*Your check: failed with exit code 3 and was not run again after the last repair\n/);
  writeFileSync(executable, agent);
  writeFileSync(join(project, 'critique.json'), JSON.stringify(plain));
  writeFileSync(join(project, 'value.txt'), '2');
  const idle = run(['--turns', '1', '--goal', 'count', '--budget', '1'], '', terminal);
  assert.match(idle.stderr, /Turn 1 \(no-action\)/);
  assert.doesNotMatch(idle.stderr, /Your check/);
});

test('a standalone summary says what the change does, what the builder reports and how to accept a suggestion', t => {
  const {project, run, executable} = fixture(t);
  const git = (...args) => execFileSync('git', args, {cwd: join(project, '..')});
  git('init', '-q');
  const adapter = {type: 'command', command: [process.execPath, executable, '{request}']};
  const config = {version: 1, goals: goals.map(goal), agents: {reviewer: adapter, builder: adapter}, loopCheck: null};
  writeFileSync(join(project, 'critique.json'), JSON.stringify(config));
  const inline = run(['--turns', '1'], 'mixed-proposal', terminal);
  assert.equal(JSON.parse(inline.stdout).turns[0].status, 'implemented', inline.stdout);
  assert.deepEqual(JSON.parse(inline.stdout).turns[0].changed, ['value.txt']);
  assert.match(inline.stderr, /What it does: Updated the value\.\n {2}Changed: app\/value\.txt\n {2}Your check: none is set\..*\n {2}The builder's own report, not a check: Read value again\n/);
  assert.match(inline.stderr, /Also: the reviewer suggests a change to your goals: Revise the counting goal\. To accept it, edit .*critique\.json\.\n/);
  assert.doesNotMatch(inline.stderr, /Queue:|add an item/);
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify(goals));
  writeFileSync(join(project, 'critique.json'), JSON.stringify({...config, goals: undefined, bundle: 'goals'}));
  assert.match(run(['--turns', '1'], 'mixed-proposal', terminal).stderr, /To accept it, edit .*goals[\\/]goals\.json\.\n/);
});

test('a standalone loop stops before any agent if PATH lacks the program in loopCheck', {skip: process.platform === 'win32'}, t => {
  const {project, run, executable} = fixture(t);
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify(goals));
  const adapter = {type: 'command', command: [process.execPath, executable, '{request}']}, tools = join(project, 'tools');
  const settings = (loopCheck, extra) => writeFileSync(join(project, 'critique.json'), JSON.stringify({version: 1, bundle: 'goals', maxRepairs: 0, agents: {reviewer: adapter, builder: adapter}, loopCheck, ...extra}));
  mkdirSync(tools);
  settings(['python', '-m', 'unittest'], {verifierEnv: {PATH: tools}});
  const refused = run(['--turns', '1']);
  assert.equal(refused.status, 2);
  assert.equal(refused.stderr, 'Error: Cannot find the program "python", which "loopCheck" in critique.json runs. Install it or correct "loopCheck".\n');
  assert(!existsSync(join(project, '.mnmx')));
  writeFileSync(join(tools, 'python3'), '#!/bin/sh\n', {mode: 0o755});
  settings([]);
  assert.match(run(['--turns', '1']).stderr, /"loopCheck" in .*critique\.json/);
  settings(['python', '-m', 'unittest'], {verifierEnv: {PATH: tools}});
  assert.match(run(['--turns', '1']).stderr, /This computer has python3, so write "python3" in its place\.\n$/);
  // The check itself looks in the same place.
  settings(['python3', '-m', 'unittest'], {verifierEnv: {PATH: tools}});
  assert.equal(run(['--turns', '1']).status, 0);

  // A program that disappears during the turn is not the agents' fault.
  writeFileSync(executable, readFileSync(executable, 'utf8') + "\nif (req.kind === 'critique-implement') fs.rmSync(path.join(req.workspace, 'tools/python3'));");
  const later = run(['--turns', '1'], '', terminal);
  assert.match(later.stderr, /Next: The unfinished edits are in your project folder\. Install python3 or correct "loopCheck" in critique\.json\. Then run the loop again\.\n$/);
  assert.doesNotMatch(later.stderr, /"agents"/);
});

test('setup mistakes name the file and the setting without a stack trace', t => {
  const {project, run} = fixture(t);
  const config = join(project, 'mnmx-harness.json'), file = join(project, 'goals/goals.json');
  const says = (args, pattern) => {
    const result = run(args);
    assert.equal(result.status, 2, result.stdout);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, pattern);
    assert.doesNotMatch(result.stderr, /\n +at |ENOENT/);
    return result.stderr;
  };
  writeFileSync(config, JSON.stringify({version: 1, source: '.', bundle: 'goals'}));
  const missing = says(['--turns', '1'], /Cannot find .*goals\/goals\.json\. The "bundle" setting in .*mnmx-harness\.json names the folder/);
  mkdirSync(join(project, 'goals'));
  for (const [text, pattern] of [['', /goals\.json is empty\. The "bundle" setting/], ['[{]', /goals\.json is not valid JSON/],
    ['{}', /must hold a list of goals/], ['[]', /has no goals/], ['[null]', /each goal in curly braces\. The "bundle" setting/], ['[{"id":"x"}]', /goal "x": a goal needs a statement/]]) {
    writeFileSync(file, text);
    says(['--turns', '1'], pattern);
  }
  writeFileSync(file, missing.trim().split('\n').at(-1));
  assert.equal(run(['--turns', '1']).status, 0, 'the example goals file works');
  says([], /for example --turns 1/);
  says(['--turns', '1', 'other.json'], /Cannot find the settings file .*other\.json/);
  says(['--turns', '1', '--project', 'nowhere'], /Cannot find the project folder .*nowhere/);
  says(['doctor', 'other.json'], /Cannot find the settings file .*other\.json/);
  says(['doctor', '--project', 'nowhere'], /Cannot find the project folder .*nowhere/);
  writeFileSync(config, '{');
  assert.doesNotMatch(says(['--turns', '1'], /mnmx-harness\.json is not valid JSON \(.+\)\. It holds the loop settings\.\n$/), /works/);
  writeFileSync(config, '');
  says(['--turns', '1'], /mnmx-harness\.json is empty\. It holds the loop settings\. A short one that works:/);
  for (const bundle of [undefined, 3]) {
    writeFileSync(config, JSON.stringify({version: 1, bundle}));
    says(['--turns', '1'], /Add "bundle": "goals" to .*mnmx-harness\.json/);
  }
  writeFileSync(config, JSON.stringify({version: 1, bundle: 'goals', loopCheck: 'npm test'}));
  says(['--turns', '1'], /"loopCheck" in .*app\/mnmx-harness\.json must be a list of words\. Write it as \["npm", "test"\]\.\n$/);
  for (const text of ['npm test -- "a b"', 'npm run lint && npm test', 'CI=1 npm test', ' ']) {
    writeFileSync(config, JSON.stringify({version: 1, bundle: 'goals', loopCheck: text}));
    says(['--turns', '1'], /mnmx-harness\.json must be a list of words, for example \["npm", "test"\]\n$/);
  }
  writeFileSync(config, JSON.stringify({version: 1, bundle: 'goals'}));
  says(['doctor'], /not in a Git repository\. Run git init and commit your files, or list the files under candidate\.include in .*mnmx-harness\.json/);
  renameSync(file, join(project, 'goals/goal.json'));
  says(['--turns', '1'], /Cannot find .*goals\/goals\.json\. Found goal\.json there\. Rename it to goals\.json if it holds your goals\. The "bundle" setting/);
  mkdirSync(file);
  says(['--turns', '1'], /goals\.json is a folder, not a file\. The "bundle" setting/);
  writeFileSync(join(project, 'critique.config.mjs'), 'export default {');
  says(['--turns', '1'], /Cannot load .*critique\.config\.mjs \(Unexpected end of input\)\. To see where it fails, run node /);
});

test('a misspelled setting stops the loop and the doctors before an agent starts, and other unknown names are allowed', t => {
  const {project, run} = fixture(t);
  const config = join(project, 'mnmx-harness.json'), module = join(project, 'critique.config.mjs');
  const settings = {version: 1, source: '.', bundle: 'goals'};
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals/goals.json'), JSON.stringify(goals));
  const refused = (name, meant, file, ...commands) => {
    for (const args of commands) {
      const result = spawnSync(process.execPath, [cli, ...args], {cwd: project, encoding: 'utf8', env: {...process.env, PATH: ''}});
      assert.equal(result.status, 2, name);
      assert.equal(result.stderr, `Error: "${name}" in ${realpathSync(file)} is not a setting. Did you mean "${meant}"?\n`);
    }
    assert(!existsSync(join(project, '.mnmx')), 'no turn started');
  };
  for (const [name, meant] of [['loopcheck', 'loopCheck'], ['agent', 'agents'], ['maxrepairs', 'maxRepairs'], ['limit', 'limits'], ['max_repairs', 'maxRepairs'], ['loop-chek', 'loopCheck'], ['Goal', 'goal'], ['budgat', 'budget'], ['scoope', 'scope'], ['loopChekc', 'loopCheck'], ['check', 'loopCheck']]) {
    writeFileSync(config, JSON.stringify({...settings, [name]: []}));
    refused(name, meant, config, ['loop', '--turns', '1'], ['loop', 'doctor', config]);
    writeFileSync(module, 'export default ' + JSON.stringify({...settings, [name]: []}));
    refused(name, meant, module, ['loop', '--turns', '1'], ['loop', 'doctor']);
    rmSync(module);
  }
  writeFileSync(config, JSON.stringify({version: 1, check: {}}));
  refused('check', 'checks', config, ['doctor', realpathSync(config)], ['run', config, '--output', 'out']);
  refused('check', 'loopCheck', config, ['feedback', 'triage', realpathSync(config), '--version', '1']);
  // Null is the same as a missing setting.
  writeFileSync(config, JSON.stringify({...settings, loopCheck: null, loopcheck: ['npm', 'test']}));
  refused('loopcheck', 'loopCheck', config, ['loop', '--turns', '1'], ['loop', 'doctor', config]);
  for (const [agents, name, place, meant] of [[{bulider: {type: 'claude'}}, 'bulider', 'under "agents"', 'builder'],
    [{reviewer: {type: 'claude', modle: 'x'}}, 'modle', 'for the "reviewer" agent', 'model'], [{builder: {Type: 'claude'}}, 'Type', 'for the "builder" agent', 'type']]) {
    writeFileSync(config, JSON.stringify({...settings, agents}));
    for (const args of [['loop', '--turns', '1'], ['loop', 'doctor', config], ['run', config, '--output', 'out']]) {
      const result = spawnSync(process.execPath, [cli, ...args], {cwd: project, encoding: 'utf8', env: {...process.env, PATH: ''}});
      assert.equal(result.stderr, `Error: "${name}" ${place} in ${realpathSync(config)} is not a setting. Did you mean "${meant}"?\n`);
    }
  }
  // A name is a note when it starts with "_", when it is not close to a setting that the command reads, or when that setting is there too.
  writeFileSync(config, JSON.stringify({...settings, loopCheck: ['{node}', '-e', '0'], loopcheck: 'was npm test', _maxRepairs: 1, constructor: 'x', agents: {note: 'x', _builder: 'x'}, note: 'x', repairCheck: 'x', description: 'x', owner: 'x', $schema: 'x'}));
  const noted = run(['--turns', '1']);
  assert.equal(noted.status, 0, noted.stderr);
});

test('every setting that the code reads is a known one', () => {
  const source = name => readFileSync(new URL('../src/' + name + '.mjs', import.meta.url), 'utf8');
  const known = [...source('contracts').matchAll(/const (?:setting|run)Names=\[([^\]]*)\]/g)].flatMap(list => list[1].match(/\w+/g));
  const names = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1]);
  const read = [
    ...names(source('critique').split('export function directionContext')[0], /\bconfig\??\.(\w+)/g),
    ...names(source('supervised').split('function checkedConfig')[1].split('\n}')[0], /\braw\.(\w+)/g),
    ...names(source('project-loop'), /settings\.config\.(\w+)/g), ...names(source('project-verification'), /\bconfig\.(\w+)/g),
    ...names(source('contracts').split('export function normalize(')[1].split('\n}')[0], /\bc\??\.(\w+)/g),
    ...names(readFileSync(fileURLToPath(import.meta.resolve('@mnmx/engine/project')), 'utf8'), /\bconfig\??\.(\w+)/g),
  ].filter(name => !['mjs', 'json', 'id', 'goalId', 'entryId'].includes(name));
  assert(read.length > 60, String(read.length));
  assert.deepEqual([...new Set(read)].filter(name => !known.includes(name)), []);
  const forAgents = source('contracts').match(/const agentNames=\[([^\]]*)\]/)[1].match(/\w+/g);
  const readForAgents = [...names(source('agents'), /\badapter\.(\w+)/g), ...names(source('contracts').split('export function normalizeAgent(')[1].split('\n}')[0], /\ba\.(\w+)/g)];
  assert.deepEqual([...new Set(readForAgents)].sort(), [...forAgents].sort());
});

test('a setting that is misspelled during a standalone turn stops the loop at the next one', t => {
  const {project, run, executable} = fixture(t);
  const config = join(project, 'mnmx-harness.json'), adapter = {type: 'command', command: [process.execPath, executable, '{request}']};
  const settings = {version: 1, goals: goals.map(goal), agents: {reviewer: adapter, builder: adapter}};
  writeFileSync(config, JSON.stringify(settings));
  writeFileSync(executable, readFileSync(executable, 'utf8') + `
if (req.kind === 'critique-plan') {
  fs.writeFileSync(req.responsePath, JSON.stringify({...result, goalProposals: result.plan.slice(0, 1), plan: []}));
  fs.writeFileSync(${JSON.stringify(config)}, ${JSON.stringify(JSON.stringify({...settings, loopChekc: ['npm', 'test']}))});
}`);
  const {status, stdout, stderr} = run(['--turns', '3'], '', terminal);
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).turns.map(turn => turn.status), ['proposed', 'blocked'], stdout);
  assert.match(stderr, /Turn 2 \(blocked\).*\n {2}Reason: "loopChekc" in .*mnmx-harness\.json is not a setting\. Did you mean "loopCheck"\?\n/);
});

test('doctor and loop doctor say which command fits an improvement loop', t => {
  const {project} = fixture(t);
  const says = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {cwd: project, encoding: 'utf8'});
    assert.equal(result.status, 2);
    assert.doesNotMatch(result.stderr, /\n +at /);
    return result.stderr;
  };
  writeFileSync(join(project, 'mnmx-harness.json'), JSON.stringify({version: 1, source: '.', bundle: 'goals', agents: {reviewer: {type: 'claude'}}}));
  assert.match(says('doctor', 'mnmx-harness.json'), /has no "checks" setting.*run npx --no-install mnmx-harness loop doctor mnmx-harness\.json\. To start a turn, run npx --no-install mnmx-harness loop --turns 1/);
  mkdirSync(join(project, 'mnmx'));
  writeFileSync(join(project, 'mnmx/loop.json'), JSON.stringify({version: 1, bundle: '.'}));
  writeFileSync(join(project, 'mnmx/goals.json'), JSON.stringify(goals));
  assert.match(says('doctor', 'mnmx/loop.json'), /To start a turn, run npx --no-install mnmx loop\./);
  execFileSync('git', ['init', '-q'], {cwd: project});
  assert.match(says('loop', 'doctor'), /Git tracks no files in .*For an ordinary turn, run npx --no-install mnmx loop in the project folder/);
});

test('findings from before the change are labelled, and the builder gets a scratch folder that is removed', t => {
  const {project, run, executable} = fixture(t);
  writeFileSync(executable, readFileSync(executable, 'utf8').replace('result.assessments=[]',
    "result.assessments=[{claim:'Value is 2',status:'failed',basis:'It is lower.',evidence:[{artifactId:'source:value.txt',observation:'Lower'}]}]") + "\nif (req.kind === 'critique-implement') fs.writeFileSync(path.join(/Put every scratch file in (.+?), using/.exec(req.instruction)[1], 'old.mjs'), '');");
  const report = JSON.parse(run(['--turns', '1']).stdout);
  const [turn] = report.turns;
  assert.equal(turn.status, 'implemented', turn.reason);
  const [claim] = turn.receipt.claims;
  assert.deepEqual([claim.claim, claim.status, claim.observed], ['Value is 2', 'failed', 'before the change']);
  assert.equal(read(join(report.run, 'receipt.json')).turns[0].claims[0].observed, 'before the change');
  const dir = join(turn.critique, 'implementation');
  const {instruction} = read(join(dir, 'request.json'));
  assert.doesNotMatch(instruction, /MNMX commits/, 'here the person commits');
  const [, scratch] = /Put every scratch file in (.+?), using/.exec(instruction);
  assert(!existsSync(scratch), scratch);
  assert.deepEqual(turn.changed, ['value.txt']);
});

test('generated folders ignore themselves unless the project tracks files in them', t => {
  const {project, run} = fixture(t);
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {cwd: project, encoding: 'utf8'});
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'base');
  const revision = report => read(join(report.turns[0].critique, 'plan.json')).revision;
  const first = JSON.parse(run(['--turns', '1']).stdout);
  assert.equal(git('status', '--porcelain', '-uall'), ' M value.txt\n');
  assert.deepEqual(first.turns[0].changed, ['value.txt']);
  for (const name of ['loops', 'critiques']) assert.equal(readFileSync(join(project, '.mnmx', name, '.gitignore'), 'utf8'), '*\n');

  // The same files give the same snapshot, with or without the ignore files. Earlier history is still read.
  git('checkout', '-q', 'value.txt');
  for (const name of ['loops', 'critiques']) rmSync(join(project, '.mnmx', name, '.gitignore'));
  git('add', '.mnmx/critiques/project.json');
  const second = JSON.parse(run(['--turns', '1']).stdout);
  assert.equal(revision(second), revision(first));
  assert.equal(read(join(second.turns[0].critique, 'index.json'))[0].lastReview.sequence, 1);
  assert(!existsSync(join(project, '.mnmx/critiques/.gitignore')), 'the project tracks this folder');
  assert(existsSync(join(project, '.mnmx/loops/.gitignore')));
});
