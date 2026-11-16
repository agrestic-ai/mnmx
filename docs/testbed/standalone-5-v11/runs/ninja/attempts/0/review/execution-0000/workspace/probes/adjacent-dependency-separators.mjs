import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = join(resolve(process.argv[2]), 'index.mjs');
const root = mkdtempSync(join(tmpdir(), 'ninja-separators-'));
let result;
try {
  function build(label, dependencies) {
    const cwd = join(root, label);
    mkdirSync(cwd);
    writeFileSync(join(cwd, 'src'), 'payload');
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule make',
      '  command = touch $out',
      'rule copy',
      '  command = test -f header && test -f stage && cp $in $out',
      'build header: make',
      'build stage: make',
      'build out: copy ' + dependencies,
      'default out',
      '',
    ].join('\n'));
    const run = spawnSync(process.execPath, [target, '-j', '2'], {
      cwd, encoding: 'utf8', timeout: 8000,
    });
    if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
    let output = null;
    try {
      output = readFileSync(join(cwd, 'out'), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return {
      exit: run.status, signal: run.signal, timedOut: Boolean(run.error),
      output, diagnostic: run.stderr?.trim() || '',
    };
  }

  const observations = {
    spaced: build('spaced', 'src | header || stage'),
    adjacentImplicit: build('implicit', 'src|header || stage'),
    adjacentOrderOnly: build('order', 'src | header||stage'),
  };
  const pass = Object.values(observations).every(x => x.exit === 0 && x.output === 'payload');
  result = { status: pass ? 'pass' : 'fail', detail: JSON.stringify(observations) };
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
