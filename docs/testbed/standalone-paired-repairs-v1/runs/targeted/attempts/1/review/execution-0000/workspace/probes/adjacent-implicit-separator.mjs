import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

function trial(entry, inputs) {
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-separator-'));
  try {
    writeFileSync(join(cwd, 'src'), 'payload\n');
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule prepare',
      '  command = cp $in $out',
      'rule consume',
      '  command = test -f header && cat $in > $out',
      'build header: prepare src',
      'build out: consume ' + inputs,
      'default out',
      '',
    ].join('\n'));
    const run = spawnSync(process.execPath, [entry, '-j', '2'], {
      cwd, encoding: 'utf8', timeout: 5000,
    });
    if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
    const read = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
    return { exit: run.status, timeout: run.error?.code === 'ETIMEDOUT',
      header: read('header'), out: read('out'), diagnostic: run.stderr.trim().slice(0, 500) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function main() {
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing public entrypoint index.mjs' };
  const control = trial(entry, 'src | header');
  const adjacent = trial(entry, 'src|header');
  const passes = result => result.exit === 0 && result.header === 'payload\n' && result.out === 'payload\n';
  return { status: passes(control) && passes(adjacent) ? 'pass' : 'fail',
    detail: JSON.stringify({ control, adjacent }) };
}

try {
  console.log(JSON.stringify(main()));
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
}
