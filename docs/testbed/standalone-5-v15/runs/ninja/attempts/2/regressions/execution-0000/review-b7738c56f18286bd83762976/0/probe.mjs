import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2]);
const sideFile = '.ninja-rebuild-cache-0.json';
const fixture = mkdtempSync(join(tmpdir(), 'ninja-command-effect-'));
function read(name) {
  try {
    return readFileSync(join(fixture, name), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
function run(stage, ...args) {
  const result = spawnSync(process.execPath, [join(target, 'index.mjs'), ...args], {
    cwd: fixture, encoding: 'utf8', timeout: 5000,
  });
  return {
    stage, exit: result.status, signal: result.signal,
    stderr: result.stderr, error: result.error?.code ?? null,
    control: read('control'), output: read('out'), sideEffect: read(sideFile),
  };
}
let result;
try {
  writeFileSync(join(fixture, 'build.ninja'), [
    'rule control',
    '  command = printf hello > $out',
    'rule produce',
    '  command = printf payload > $out && printf side-effect > ' + sideFile,
    'build control: control',
    'build out: produce',
    '',
  ].join('\n'));
  const runs = [run('control', 'control'), run('build', 'out'), run('unchanged rebuild', 'out')];
  const infrastructure = runs.some(run => run.error || run.signal);
  const correct = runs.every(run => run.exit === 0 && run.control === 'hello') &&
    runs.slice(1).every(run => run.output === 'payload' && run.sideEffect === 'side-effect');
  result = {status: infrastructure ? 'infrastructure' : correct ? 'pass' : 'fail', detail: JSON.stringify(runs)};
} finally {
  rmSync(fixture, {recursive: true, force: true});
}
console.log(JSON.stringify(result));
