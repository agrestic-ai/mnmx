import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const cwd = mkdtempSync(join(tmpdir(), 'ninja-command-identity-'));
let result;
try {
  const entry = resolve(process.argv[2], 'index.mjs');
  const steps = [];
  function build(label, word, extra = '') {
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule write',
      '  command = printf ' + word + ' > $out && printf x >> runs',
      'build out: write',
      'default out',
      extra,
      '',
    ].join('\n'));
    const run = spawnSync(process.execPath, [entry], { cwd, encoding: 'utf8', timeout: 5000 });
    if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
    function read(name) {
      try { return readFileSync(join(cwd, name), 'utf8'); }
      catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    }
    steps.push({
      label, exit: run.status, signal: run.signal, output: read('out'), runs: read('runs'),
      ...(run.status === 0 ? {} : { diagnostic: (run.stderr || run.stdout || '').trim() }),
    });
  }

  build('initial', 'alpha');
  build('unchanged control', 'alpha');
  build('changed command with unrelated phony declaration', 'beta',
    'build .rebuild-ninja-state.json: phony');
  build('restored original manifest', 'alpha');

  const expected = [['alpha', 'x'], ['alpha', 'x'], ['beta', 'xx'], ['alpha', 'xxx']];
  const pass = steps.every((step, i) =>
    step.exit === 0 && step.output === expected[i][0] && step.runs === expected[i][1]);
  result = { status: pass ? 'pass' : 'fail', detail: JSON.stringify(steps) };
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
