import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');

function build(input) {
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-dir-alias-'));
  try {
    writeFileSync(join(cwd, 'build.ninja'), `rule prepare
  command = mkdir dir && echo payload > dir/source
rule consume
  command = cat dir/source > $out
build dir: prepare
build out: consume || ${input}
`);
    const result = spawnSync(process.execPath, [entry, 'out'], {
      cwd, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL',
    });
    if (result.error && result.error.code !== 'ETIMEDOUT') throw result.error;
    const output = join(cwd, 'out');
    return {
      exit: result.status,
      signal: result.signal,
      timedOut: result.error?.code === 'ETIMEDOUT',
      content: existsSync(output) ? readFileSync(output, 'utf8') : null,
      diagnostic: result.stderr.trim(),
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

let result;
try {
  if (!existsSync(entry)) {
    result = { status: 'fail', detail: 'Missing public index.mjs entrypoint.' };
  } else {
    const control = build('dir');
    const alias = build('dir/');
    const succeeds = run => run.exit === 0 && run.content === 'payload\n';
    result = {
      status: succeeds(control) && succeeds(alias) ? 'pass' : 'fail',
      detail: JSON.stringify({ control, alias }),
    };
  }
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
}
console.log(JSON.stringify(result));
