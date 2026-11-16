import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const entry = path.resolve(process.argv[2], 'index.mjs');
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ninja-review-'));
const file = name => path.join(cwd, name);
const write = (name, text) => fs.writeFileSync(file(name), text);
const read = name => fs.existsSync(file(name)) ? fs.readFileSync(file(name), 'utf8') : null;
const run = (stage, ...args) => {
  const result = spawnSync(process.execPath, [entry, ...args], {
    cwd, encoding: 'utf8', timeout: 5000
  });
  return { stage, exit: result.status, signal: result.signal,
    error: result.error?.code, stdout: result.stdout, stderr: result.stderr };
};
let evidence;
let pass = false;
try {
  write('build.ninja', `stem = global
rule write
  command = printf %s $stem > $out
build control: write
build $stem.txt: write
  stem = local
`);
  const control = run('literal target control', 'control');
  const target = run('edge-scoped target', 'local.txt');
  evidence = { runs: [control, target], control: read('control'), local: read('local.txt') };
  pass = control.exit === 0 && evidence.control === 'global' &&
    target.exit === 0 && evidence.local === 'local';
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
const infrastructure = evidence.runs.some(run => run.error || run.signal);
console.log(JSON.stringify({
  status: infrastructure ? 'infrastructure' : pass ? 'pass' : 'fail',
  detail: JSON.stringify(evidence)
}));
