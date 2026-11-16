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
  write('src', 'payload');
  write('header', 'implicit');
  write('stamp', 'order-only');
  write('build.ninja', `rule copy
  command = cp $in $out
build control: copy src | header || stamp
build compact: copy src|header||stamp
`);
  const control = run('spaced separators', 'control');
  const compact = run('adjacent separators', 'compact');
  evidence = { runs: [control, compact], control: read('control'), compact: read('compact') };
  pass = control.exit === 0 && compact.exit === 0 &&
    evidence.control === 'payload' && evidence.compact === 'payload';
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
const infrastructure = evidence.runs.some(run => run.error || run.signal);
console.log(JSON.stringify({
  status: infrastructure ? 'infrastructure' : pass ? 'pass' : 'fail',
  detail: JSON.stringify(evidence)
}));
