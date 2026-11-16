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
  const date = year => new Date(Date.UTC(year, 0, 1));
  const stamp = (name, year) => fs.utimesSync(file(name), date(year), date(year));
  write('seed', 'old');
  stamp('seed', 2000);
  write('build.ninja', `rule produce
  command = cp seed generated && touch -t 200101010000 generated
rule consume
  command = cat generated >> out && echo out: generated > out.d
  depfile = out.d
build generated: produce seed
build out: consume || generated
default out
`);
  const first = run('initial default build');
  const initial = read('out');
  const steady = run('unchanged default build');
  const unchanged = read('out');
  write('seed', 'new');
  stamp('seed', 2003);
  const changed = run('default build after seed change');
  evidence = { runs: [first, steady, changed], initial, unchanged,
    generated: read('generated'), output: read('out') };
  pass = evidence.runs.every(run => run.exit === 0) && initial === 'old' &&
    unchanged === 'old' && evidence.generated === 'new' && evidence.output === 'oldnew';
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
const infrastructure = evidence.runs.some(run => run.error || run.signal);
console.log(JSON.stringify({
  status: infrastructure ? 'infrastructure' : pass ? 'pass' : 'fail',
  detail: JSON.stringify(evidence)
}));
