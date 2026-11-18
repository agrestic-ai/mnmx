import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const exec = promisify(execFile);
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const docs = join(repo, 'docs/testbed/matched-comparison');
const example = join(repo, 'packages/harness/examples/regexparam');

test('paired runner spends the same repair budget and scores fresh defects independently', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'agrestic-pair-test-'));
  try {
    const pilot = JSON.parse(await readFile(join(docs, 'regexparam.json'), 'utf8'));
    const fake = join(directory, 'fake-codex');
    const spec = join(directory, 'spec.json');
    const output = join(directory, 'output');
    await writeFile(fake, `#!/usr/bin/env node
const { readFileSync, writeFileSync, readdirSync, copyFileSync } = require('node:fs');
const { join } = require('node:path');
const option = name => process.argv[process.argv.indexOf(name) + 1];
const schema = JSON.parse(readFileSync(option('--output-schema'), 'utf8'));
const response = { requestHash: schema.properties.requestHash.const, summary: 'Fixture only' };
const artifact = join(option('--cd'), 'artifact');
const reference = ${JSON.stringify(join(example, 'original'))};
if (schema.properties.verdict) Object.assign(response, {verdict: 'pass', findings: []});
else if (!readdirSync(artifact).length) writeFileSync(join(artifact, 'index.js'), 'no implementation');
else for (const file of ['index.js', 'package.json']) copyFileSync(join(reference, file), join(artifact, file));
writeFileSync(option('--output-last-message'), JSON.stringify(response));
console.log(JSON.stringify({ type: 'thread.started', thread_id: 'fixture-only' }));
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 20, cache_write_input_tokens: 10, output_tokens: 10 } }));
`, { mode: 0o755 });
    await writeFile(spec, JSON.stringify({
      ...pilot,
      harnessConfig: join(example, 'agrestic-harness.json'),
      maxRepairs: 1,
      order: ['agrestic', 'simple'],
      provider: { ...pilot.provider, executable: fake },
      pricesUsdPerMillion: { 'gpt-6.2-sol': { input: 10, cachedInput: 1, cacheWriteInput: 5, output: 20 } },
      evaluator: { ...pilot.evaluator, root: join(docs, 'evaluator'), reference: join(example, 'original') },
    }));
    await exec(process.execPath, [join(repo, 'scripts/testbed/matched-comparison/run.mjs'), spec, output], { timeout: 20_000 });
    const { arms } = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    for (const arm of Object.values(arms)) {
      assert.equal(arm.attempts.length, 2);
      assert.equal(arm.firstPassSuccess, false);
      assert.equal(arm.repairedSuccess, true);
      assert.equal(arm.finalSuccess, true);
      assert.equal(arm.firstPassDefects, 11);
      assert.equal(arm.finalDefects, 0);
      assert.equal(arm.tokens.input_tokens, 400);
      assert.equal(arm.estimatedUsdPerSuccess, 0.00388);
    }
    for (const attempt of ['0', '1']) {
      for (const phase of ['build', 'review']) {
        const paths = [
          join(output, 'simple', 'attempts', attempt, phase, 'agent-prompt.txt'),
          join(output, 'agrestic', 'attempts', attempt, phase, 'execution-0000', 'provider', 'agent-prompt.txt'),
        ];
        const prompts = await Promise.all(paths.map(path => readFile(path, 'utf8')));
        assert.equal(prompts[0].replace(/[0-9a-f]{64}/g, '<request hash>'), prompts[1].replace(/[0-9a-f]{64}/g, '<request hash>'));
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
