import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const mnmx = fileURLToPath(new URL('cli.js', import.meta.resolve('@mnmx/engine')));

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const terminal = ['--import', 'data:text/javascript,process.stderr.isTTY=true'];

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'mnmx-progress-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const project = join(root, 'project');
  mkdirSync(project);
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {cwd: project, encoding: 'utf8'});
  git('init', '-q');
  writeFileSync(join(project, 'README.md'), 'Project promise');
  writeFileSync(join(project, '.gitignore'), 'node_modules\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  execFileSync(process.execPath, [mnmx, 'init'], {cwd: project});
  mkdirSync(join(project, 'node_modules/@mnmx'), {recursive: true});
  symlinkSync(fileURLToPath(new URL('../', import.meta.url)), join(project, 'node_modules/@mnmx/harness'), 'dir');
  const adapter = join(root, 'agent.mjs');
  writeFileSync(adapter, `import {readFileSync, writeFileSync} from 'node:fs';
const request = JSON.parse(readFileSync(process.argv[2]));
const answers = {
  'critique-review': {summary: 'No example', gap: 'No example', nextStep: 'Write one', readyToPlan: true, evidence: [{path: 'README.md', quote: 'Project promise'}]},
  'critique-plan': {summary: 'Write one', goalProposals: [], plan: [{action: 'Write one', goals: [request.reviews?.[0].goalId], rationale: 'Missing', verify: 'Read it', tradeoff: null}]},
  'critique-implement': {summary: 'Wrote one', verified: true, verification: 'Read it'},
};
const suggestion = process.env.SUGGEST_GOAL && request.kind === 'critique-plan' ? {goalProposals: answers[request.kind].plan, plan: []} : {};
if (request.kind === 'critique-implement') writeFileSync(request.workspace + '/example.txt', 'example');
writeFileSync(request.responsePath, JSON.stringify({requestHash: request.requestHash, ...answers[request.kind], ...suggestion}));`);
  const config = join(project, 'mnmx/loop.json');
  const agent = {type: 'command', command: [process.execPath, adapter, '{request}']};
  writeFileSync(config, JSON.stringify({...JSON.parse(readFileSync(config)), agents: {reviewer: agent, builder: agent}, loopCheck: ['{node}', '-e', '0']}));
  git('add', '-A');
  git('commit', '-qm', 'setup');
  const loop = (node = [], env = {}) => spawnSync(process.execPath, [...node, mnmx, 'loop', '--goal', 'project.behavior'], {cwd: project, encoding: 'utf8', env: {...process.env, ...env}});
  return {project, config, git, loop};
}

test('mnmx loop shows its steps in a terminal and names the branch to merge', t => {
  const {project, git, loop} = fixture(t);
  const {stdout, stderr} = loop(terminal);
  const [turn] = JSON.parse(stdout).turns;
  assert.equal(turn.status, 'implemented', turn.reason);
  for (const step of ['Reviewing the project', 'Planning the change', 'Making the change', 'Checking the result']) assert(stderr.includes('s  ' + step + ' for goal project.behavior\n'), stderr);
  assert(stderr.includes('Your check: passed\n'), stderr);
  const command = /See it: git (diff \S+)\n/.exec(stderr)[1];
  assert.match(git(...command.split(' ')), /\+example/);
  assert(stderr.includes('Next: To keep the change, run git merge ' + turn.branch), stderr);
  git('merge', '-q', turn.branch);
  assert.equal(readFileSync(join(project, 'example.txt'), 'utf8'), 'example');

  const remove = /Then delete its working copy with git (worktree remove) (\S+)\n/.exec(stderr);
  git(...remove[1].split(' '), remove[2]);
  assert.equal(git('worktree', 'list').trim().split('\n').length, 1);

  const next = loop();
  assert.equal(JSON.parse(next.stdout).status, 'empty');
  assert.equal(next.stderr, '');
});

test('after a suggested goal change, the next step starts a new turn', t => {
  const {config, loop} = fixture(t);
  const first = loop(terminal, {SUGGEST_GOAL: '1'});
  assert.equal(JSON.parse(first.stdout).turns[0].status, 'proposed', first.stderr);
  const item = JSON.parse(/Next: .* add an item with a new ID under "items" in mnmx\/loop\.json, such as (\{.*?\})/.exec(first.stderr)[1]);
  writeFileSync(config, JSON.stringify({...JSON.parse(readFileSync(config)), items: [{...item, goal: 'project.behavior'}]}));
  const second = loop(terminal, {SUGGEST_GOAL: ''});
  assert.equal(JSON.parse(second.stdout).turns[0].status, 'implemented', second.stderr);
});

test('a damaged goals or settings file is named in an initialized project', t => {
  const {project, config} = fixture(t);
  const goals = join(project, 'mnmx/goals.json');
  const says = pattern => {
    for (const command of [[cli, 'loop', '--turns', '1'], [mnmx, 'loop']]) {
      const {status, stdout, stderr} = spawnSync(process.execPath, command, {cwd: project, encoding: 'utf8'});
      assert.equal(status, 2);
      assert.equal(stdout, '');
      assert.match(command[0] === mnmx ? JSON.parse(stderr).error : stderr, pattern);
      assert.doesNotMatch(stderr, /\n +at |ENOENT/);
    }
  };
  const settings = readFileSync(config, 'utf8');
  writeFileSync(config, JSON.stringify({...JSON.parse(settings), loopCheck: 'npm test'}));
  says(/"loopCheck" in mnmx\/loop\.json must be a list of words\. Write it as \["npm", "test"\]\./);
  const {agents, ...others} = JSON.parse(settings);
  writeFileSync(config, JSON.stringify({...others, agent: agents}));
  says(/"agent" in mnmx\/loop\.json is not a setting\. Did you mean "agents"\?/);
  assert(!existsSync(join(project, '.git/mnmx-pilot/loops')), 'no turn started');
  const doctor = spawnSync(process.execPath, [mnmx, 'loop', 'doctor'], {cwd: project, encoding: 'utf8'});
  assert.match(JSON.parse(doctor.stderr).error, /"agent" in .*mnmx\/loop\.json is not a setting\. Did you mean "agents"\?/);
  writeFileSync(config, settings);
  for (const [text, pattern] of [['{', /mnmx\/goals\.json is not valid JSON .*The "bundle" setting in .*mnmx\/loop\.json/], ['[null]', /mnmx\/goals\.json must hold a list with at least one goal/]]) {
    writeFileSync(goals, text);
    says(pattern);
  }
  rmSync(goals);
  says(/Cannot find .*mnmx\/goals\.json\. The "bundle" setting in .*mnmx\/loop\.json names the folder/);
  writeFileSync(config, '{');
  says(/mnmx\/loop\.json is not valid JSON .*It holds the loop settings/);
});
