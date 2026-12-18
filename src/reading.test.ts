import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));

function trial(options: string[], scenario = '') {
  const project = mkdtempSync(join(tmpdir(), 'reading-test-'));
  const artifact = join(project, 'Story.md');
  const original = '# Story\n\nA visitor enters.\n';
  writeFileSync(artifact, original);
  writeFileSync(join(project, 'intent.txt'), 'Private intention.');
  if (options.includes('--from')) {
    const prior = join(project, 'previous');
    mkdirSync(prior);
    const material = {title: 'Story.md', artifact: scenario === 'stale' ? 'An earlier draft.' : original};
    for (const [name, record] of Object.entries({
      'input.json': {model: 'previous-model'}, 'candidate.json': {source: material.artifact},
      'second-reading-request.json': {material}, 'second-reading.json': {reply: 'Saved reading.'},
      'assessment.json': {reply: 'Earlier assessment.'}, 'comparison.json': {reply: {prediction: 'Prior prediction.'}},
      'first-reading-request.json': {material: {title: 'Story.md', artifact: 'First draft.'}},
    })) writeFileSync(join(prior, name), JSON.stringify(record));
  }
  const executable = join(project, 'test-reader');
  writeFileSync(executable, `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const prompt = fs.readFileSync(0, 'utf8');
const calls = ${JSON.stringify(join(project, 'requests.jsonl'))};
const index = fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\\n').length : 0;
fs.appendFileSync(calls, JSON.stringify({prompt, model: args[args.indexOf('--model')+1], files: fs.readdirSync('.')}) + '\\n');
const scenario = ${JSON.stringify(scenario)};
const edits = scenario === 'no-gap' ? [] : [{before: 'enters', after: 'knocks'}];
if (scenario === 'bad-edit') edits[0].before = 'missing';
if (scenario === 'concurrent' && index === 3) fs.writeFileSync(${JSON.stringify(artifact)}, 'New author draft');
const replies = [ JSON.stringify({comparison: 'Private comparison.', prediction: 'Private prediction.', edits}), 'A guest waits.', 'The visit now feels uncertain.'];
if (!${JSON.stringify(options.includes('--from'))}) replies.unshift('A visit.');
fs.writeFileSync(args[args.indexOf('--output-last-message')+1], replies[index]);
const event = type => console.log(JSON.stringify(type));
event({type:'thread.started', thread_id:String(index)});
if (scenario === 'outside') event({type:'item.started',item:{type:'command_execution'}});
event({type:'item.completed',item:{type:'agent_message'}});
event({type:'turn.completed'});
`, {mode: 0o755});
  try {
    const child = spawnSync(process.execPath, [cli, 'reading', 'Story.md', '--intent', 'intent.txt', '--codex', executable, ...options],
      {cwd: project, encoding: 'utf8'});
    const history = join(project, '.mnmx', 'readings');
    const run = join(history, readdirSync(history)[0]!);
    return {child, original, source: readFileSync(artifact, 'utf8'), files: readdirSync(run),
      calls: existsSync(join(project, 'requests.jsonl')) ? readFileSync(join(project, 'requests.jsonl'), 'utf8').trim().split('\n').map(row => JSON.parse(row)) : []};
  } finally { rmSync(project, {recursive: true, force: true}); }
}

test('reading preserves both independent readings and only applies screened, exact edits', () => {
  const {child, calls, source, files} = trial(['--revise', '--model', 'custom-model']);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(JSON.parse(child.stdout).status, 'revised');
  assert.equal(source, '# Story\n\nA visitor knocks.\n');
  assert.equal(calls.length, 4);
  for (const call of calls) assert.equal(call.model, 'custom-model');
  for (const i of [0, 2]) {
    assert.doesNotMatch(calls[i].prompt, /Private|A visit\.|reading-test-/);
    assert.deepEqual(calls[i].files, []);
  }
  assert.match(calls[0].prompt, /visitor enters/);
  assert.match(calls[2].prompt, /visitor knocks/);
  assert.match(calls[1].prompt, /Private intention/);
  assert.match(calls[3].prompt, /A guest waits/);
  assert.ok(files.includes('first-reading.json') && files.includes('second-reading.json'));
});

test('default reading only compares, and an aligned reading avoids a needless rewrite', () => {
  for (const [options, scenario, status] of [[[], '', 'reviewed'], [['--revise'], 'no-gap', 'unchanged']] as const) {
    const r = trial([...options], scenario);
    assert.equal(r.child.status, 0, r.child.stderr);
    assert.equal(JSON.parse(r.child.stdout).status, status);
    assert.equal(r.source, r.original);
    assert.equal(r.calls.length, 2);
    for (const call of r.calls) assert.equal(call.model, 'gpt-6.3-astra');
  }
});

test('reading rejects outside activity, stale edits and source drift before touching the artifact', () => {
  for (const scenario of ['outside', 'bad-edit', 'concurrent']) {
    const r = trial(['--revise'], scenario);
    assert.equal(r.child.status, 2);
    assert.equal(r.source, scenario === 'concurrent' ? 'New author draft' : r.original);
    assert.match(r.child.stderr, /Reading evidence/);
    if (scenario === 'outside') assert.equal(r.calls.length, 1);
  }
});

test('continuing a revision reuses its saved candidate reading and refuses a stale one', () => {
  const options = ['--from', 'previous', '--revise'];
  const resumed = trial(options);
  assert.equal(resumed.child.status, 0, resumed.child.stderr);
  assert.equal(resumed.calls.length, 3);
  assert.match(resumed.calls[0].prompt, /Saved reading/);
  assert.match(resumed.calls[0].prompt, /Earlier assessment/);
  assert.doesNotMatch(resumed.calls[1].prompt, /Saved reading|Private|Earlier assessment|Prior prediction/);
  const stale = trial(options, 'stale');
  assert.equal(stale.child.status, 2);
  assert.equal(stale.calls.length, 0);
  assert.equal(stale.source, stale.original);
});
