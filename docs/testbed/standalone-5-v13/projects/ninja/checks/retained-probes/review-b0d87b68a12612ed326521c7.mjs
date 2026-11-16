import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2]);
const depfile = '.ninja-rebuild-state.json';
const cwd = mkdtempSync(join(tmpdir(), 'ninja-generated-depfile-'));
let report;
try {
  const write = (name, body) => writeFileSync(join(cwd, name), body);
  const read = name => {
    try {
      return readFileSync(join(cwd, name), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  };
  write('src', 'payload\n');
  write('build.ninja', [
    'rule copy',
    '  command = cat $in >> $out && echo $out: $in > $dep_path',
    '  depfile = $dep_path',
    'build control: copy src',
    '  dep_path = control.d',
    'build out: copy src',
    '  dep_path = ' + depfile,
    'default control out',
    '',
  ].join('\n'));

  const runs = Array.from({ length: 2 }, () => {
    const run = spawnSync(process.execPath, [join(target, 'index.mjs')], {
      cwd, encoding: 'utf8', timeout: 5000,
    });
    return {
      exit: run.status,
      error: run.error?.code,
      signal: run.signal,
      stderr: run.stderr?.trim(),
      control: read('control'),
      controlDepfile: read('control.d'),
      out: read('out'),
      depfile: read(depfile),
    };
  });
  const listsSource = (value, name) => {
    if (value === null) return false;
    const fields = value.trim().split(':');
    return fields.length === 2 && fields[0].trim() === name &&
      fields[1].trim().split(/\s+/).join(' ') === 'src';
  };
  const pass = runs.every(run => run.exit === 0 &&
    run.control === 'payload\n' && listsSource(run.controlDepfile, 'control') &&
    run.out === 'payload\n' && listsSource(run.depfile, 'out'));
  report = {
    status: runs.some(run => run.error && run.error !== 'ETIMEDOUT')
      ? 'infrastructure' : pass ? 'pass' : 'fail',
    detail: JSON.stringify(runs),
  };
} catch (error) {
  report = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(report));
