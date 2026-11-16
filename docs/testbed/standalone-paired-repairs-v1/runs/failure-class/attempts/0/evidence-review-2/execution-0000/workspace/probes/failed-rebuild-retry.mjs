import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function review() {
  if (!process.argv[2]) throw new Error('Target directory argument required');
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing index.mjs' };
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-failed-retry-'));
  try {
    const read = name => {
      const path = join(cwd, name);
      return existsSync(path) ? readFileSync(path, 'utf8') : null;
    };
    const run = () => {
      const result = spawnSync(process.execPath, [entry], {
        cwd, encoding: 'utf8', timeout: 4000, killSignal: 'SIGKILL',
      });
      if (result.error) throw result.error;
      return {
        exit: result.status, signal: result.signal, out: read('out'),
        attempts: (read('attempts') ?? '').split('\n').filter(line => line === 'attempted').length,
      };
    };
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule copy',
      '  command = cp src out && echo attempted >> attempts && grep -q good src',
      'build out: copy src',
      '',
    ].join('\n'));
    const src = join(cwd, 'src');
    const out = join(cwd, 'out');
    const older = new Date(Date.now() - 60000);
    const newer = new Date(Date.now() - 30000);
    writeFileSync(src, 'good\n');
    utimesSync(src, older, older);
    const initial = run();
    const unchanged = run();
    if (existsSync(out)) utimesSync(out, older, older);
    writeFileSync(src, 'bad\n');
    utimesSync(src, newer, newer);
    const failed = run();
    const retry = run();
    const completed = step => step.signal === null && Number.isInteger(step.exit);
    const matches = (step, success, content, attempts) =>
      completed(step) && (step.exit === 0) === success &&
      step.out === content && step.attempts === attempts;
    const pass = matches(initial, true, 'good\n', 1) &&
      matches(unchanged, true, 'good\n', 1) &&
      matches(failed, false, 'bad\n', 2) &&
      matches(retry, false, 'bad\n', 3);
    return { status: pass ? 'pass' : 'fail', detail: JSON.stringify({ initial, unchanged, failed, retry }) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

let result;
try {
  result = review();
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
}
console.log(JSON.stringify(result));
