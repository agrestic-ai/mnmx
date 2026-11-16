import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

function run(target) {
  if (!target) return {status: 'infrastructure', detail: 'Supply a target directory'};
  const entry = resolve(target, 'index.mjs');
  if (!existsSync(entry)) return {status: 'fail', detail: 'Missing public index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-edge-binding-'));
  try {
    writeFileSync(join(cwd, 'build.ninja'), [
      'stem = global',
      'rule emit',
      '  command = printf %s $stem > $out',
      'build control: emit',
      'build scoped: emit',
      '  stem = ${stem}-local',
      'default control scoped',
      '',
    ].join('\n'));
    const stages = [];
    for (const stage of ['control', 'scoped']) {
      const result = spawnSync(process.execPath, [entry, stage], {
        cwd, encoding: 'utf8', timeout: 5000,
      });
      const file = join(cwd, stage);
      const content = existsSync(file) ? readFileSync(file, 'utf8') : null;
      stages.push({stage, exit: result.status, signal: result.signal,
        stderr: result.stderr, error: result.error?.message, content});
      const detail = JSON.stringify(stages);
      if (result.error || result.signal) return {status: 'infrastructure', detail};
      const expected = stage === 'control' ? 'global' : 'global-local';
      if (result.status !== 0 || content !== expected) return {status: 'fail', detail};
    }
    return {status: 'pass', detail: JSON.stringify(stages)};
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

try {
  console.log(JSON.stringify(run(process.argv[2])));
} catch (error) {
  console.log(JSON.stringify({status: 'infrastructure', detail: String(error)}));
}
