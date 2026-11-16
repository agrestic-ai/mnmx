import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-output-collision-'));
try {
  writeFileSync(join(cwd, 'build.ninja'), `rule generate
  command = printf '%s' payload > $out
rule copy
  command = cat $in > $out
build plain: generate
build .rebuild-ninja-state.json: generate
build control: copy plain
build result: copy .rebuild-ninja-state.json
default control result
`);
  const run = () => spawnSync(process.execPath, [entry], {cwd, encoding: 'utf8', timeout: 5000});
  const read = file => existsSync(join(cwd, file)) ? readFileSync(join(cwd, file), 'utf8') : null;
  const first = run();
  const snapshot = () => Object.fromEntries(['control', 'result', 'plain', '.rebuild-ninja-state.json'].map(file => [file, read(file)]));
  const before = snapshot();
  const second = first.status === 0 ? run() : null;
  const after = snapshot();
  const infrastructure = [first, second].some(r => r?.error && r.error.code !== 'ETIMEDOUT');
  const matches = first.status === 0 && second?.status === 0 &&
    [before, after].every(files => Object.values(files).every(content => content === 'payload'));
  console.log(JSON.stringify({
    status: infrastructure ? 'infrastructure' : matches ? 'pass' : 'fail',
    detail: JSON.stringify({exits: [first.status, second?.status], before, after, stderr: [first.stderr, second?.stderr], errors: [first.error?.message, second?.error?.message]}),
  }));
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
