import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));
const revised = '# Project rules\n\nKeep local notes.\n\nUse Agrestic to check goals.\n';

function temporary(run: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), 'agrestic-setup-'));
  try {
    run(root);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}

function fixture(root: string, agentBody: string) {
  const repo = join(root, 'repo with spaces');
  const codex = join(root, 'fake codex');
  const request = join(root, 'request.json');
  mkdirSync(repo);
  writeFileSync(codex, `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(${JSON.stringify(request)}, JSON.stringify({args, prompt}));
const respond = result => fs.writeFileSync(args[args.indexOf('--output-last-message') + 1], JSON.stringify(result));
${agentBody}
`, {mode: 0o755});

  return {
    repo,
    run(...args: string[]) {
      return spawnSync(process.execPath, [cli, 'setup', ...args, '--codex', codex], {
        cwd: root,
        encoding: 'utf8',
        timeout: 15000,
      });
    },
    request() {
      return JSON.parse(readFileSync(request, 'utf8')) as {args: string[]; prompt: string};
    },
  };
}

const standardResponse = `respond({content:${JSON.stringify(revised)}, summary:'Updated project guidance'});`;

test('setup asks Sol for guidance and creates AGENTS.md in the selected directory', () => temporary(root => {
  const project = fixture(root, standardResponse);
  const result = project.run('repo with spaces');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).status, 'created');
  assert.equal(JSON.parse(result.stdout).model, 'gpt-6.1-sol');
  assert.equal(readFileSync(join(project.repo, 'AGENTS.md'), 'utf8'), revised);

  const {args, prompt} = project.request();
  assert.equal(args[0], 'exec');
  assert.equal(args[args.indexOf('--model') + 1], 'gpt-6.1-sol');
  assert.equal(args[args.indexOf('--sandbox') + 1], 'read-only');
  assert.match(prompt, /Agrestic/);
}));

test('setup previews the proposed revision of lowercase instructions and reports identical reruns', () => temporary(root => {
  const project = fixture(root, standardResponse);
  const file = join(project.repo, 'agents.md');
  const existing = '# Project rules\n\nKeep local notes.\n';
  writeFileSync(file, existing);

  const preview = project.run(project.repo, '--dry-run', '--model', 'custom-model');
  assert.equal(preview.status, 0, preview.stderr);
  const output = JSON.parse(preview.stdout);
  assert.equal(output.status, 'preview');
  assert.equal(output.model, 'custom-model');
  assert.equal(output.content, revised);
  assert.equal(output.summary, 'Updated project guidance');
  const request = project.request();
  assert.equal(request.args[request.args.indexOf('--model') + 1], 'custom-model');
  assert.match(request.prompt, /Keep local notes/);
  assert.equal(readFileSync(file, 'utf8'), existing);

  const updated = project.run(project.repo);
  assert.equal(updated.status, 0, updated.stderr);
  assert.equal(JSON.parse(updated.stdout).status, 'updated');
  assert.deepEqual(readdirSync(project.repo), ['agents.md']);
  assert.equal(readFileSync(file, 'utf8'), revised);

  const unchanged = project.run(project.repo);
  assert.equal(unchanged.status, 0, unchanged.stderr);
  assert.equal(JSON.parse(unchanged.stdout).status, 'unchanged');
}));

test('setup preserves existing instructions on agent failure or invalid response', () => temporary(root => {
  for (const [name, body] of [
    ['agent failure', 'process.stderr.write("agent offline"); process.exit(17);'],
    ['blank guidance', 'respond({content:"   ", summary:"Updated project guidance"});'],
    ['missing summary', 'respond({content:"# Replacement"});'],
  ] as const) {
    const caseRoot = join(root, name);
    mkdirSync(caseRoot);
    const project = fixture(caseRoot, body);
    const file = join(project.repo, 'AGENTS.md');
    const existing = '# Local instructions\r\nKeep café.  ';
    writeFileSync(file, existing);

    const result = project.run(project.repo);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(readFileSync(file, 'utf8'), existing);
  }
}));

test('setup preserves concurrent edits made during agent execution', () => temporary(root => {
  const file = join(root, 'repo with spaces', 'AGENTS.md');
  const concurrent = '# Concurrent instructions\n';
  const project = fixture(root, `
fs.writeFileSync(${JSON.stringify(file)}, ${JSON.stringify(concurrent)});
${standardResponse}
`);
  writeFileSync(file, '# Original instructions\n');

  const result = project.run(project.repo);
  assert.equal(result.status, 2, result.stderr);
  assert.equal(readFileSync(file, 'utf8'), concurrent);
}));

test('setup rejects invalid flags and arguments before invoking the agent', () => temporary(root => {
  const project = fixture(root, standardResponse);
  for (const args of [[project.repo, root], [project.repo, '--config', 'custom.mjs'], ['--unknown']]) {
    const result = project.run(...args);
    assert.equal(result.status, 2, result.stderr);
  }
  assert.throws(() => project.request(), {code: 'ENOENT'});
  assert.deepEqual(readdirSync(project.repo), []);
}));
