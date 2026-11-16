import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const work = mkdtempSync(join(tmpdir(), 'ninja-separator-'));
let result;
try {
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) {
    result = { status: 'fail', detail: 'Missing public index.mjs' };
  } else {
    const trials = [];
    for (const [stage, input] of [['spaced control', 'src || header'], ['compact', 'src||header']]) {
      const output = stage === 'compact' ? 'compact' : 'control';
      writeFileSync(join(work, 'src'), 'payload\n');
      writeFileSync(join(work, 'header.seed'), 'header\n');
      rmSync(join(work, 'header'), { force: true });
      writeFileSync(join(work, 'build.ninja'), [
        'rule copy',
        '  command = cp $in $out',
        'rule consume',
        '  command = test -f header && cp $in $out',
        'build header: copy header.seed',
        `build ${output}: consume ${input}`,
        '',
      ].join('\n'));
      const run = spawnSync(process.execPath, [entry, '-j', '2', output], {
        cwd: work, encoding: 'utf8', timeout: 8000,
      });
      const file = join(work, output);
      const trial = {
        stage, input, exit: run.status, signal: run.signal,
        stderr: run.stderr, stdout: run.stdout, error: run.error?.code ?? null,
        content: existsSync(file) ? readFileSync(file, 'utf8') : null,
      };
      trials.push(trial);
      if (run.error || run.signal || run.status !== 0 || trial.content !== 'payload\n') break;
    }
    const last = trials.at(-1);
    const status = trials.some(t => t.error || t.signal) ? 'infrastructure'
      : trials.length === 2 && last.exit === 0 && last.content === 'payload\n' ? 'pass' : 'fail';
    result = { status, detail: JSON.stringify(trials) };
  }
} catch (error) {
  result = { status: 'infrastructure', detail: String(error.stack ?? error) };
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
