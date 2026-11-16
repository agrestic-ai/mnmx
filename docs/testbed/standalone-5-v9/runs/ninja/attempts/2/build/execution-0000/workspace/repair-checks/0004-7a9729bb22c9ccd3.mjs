import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const target = path.resolve(process.argv[2], 'index.mjs');
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ninja-missing-output-'));
const file = name => path.join(cwd, name);
const read = name => fs.existsSync(file(name)) ? fs.readFileSync(file(name), 'utf8') : null;
const run = () => {
  const result = spawnSync(process.execPath, [target, 'final'], {
    cwd, encoding: 'utf8', timeout: 5000
  });
  if (result.error) throw result.error;
  return result;
};
let evidence;
try {
  fs.writeFileSync(file('build.ninja'), `rule generate
  command = cat payload > mid && touch -r stamp mid
rule consume
  command = cat mid > final
build mid: generate
build final: consume mid
`);
  fs.writeFileSync(file('payload'), 'first');
  fs.writeFileSync(file('stamp'), '');
  const old = new Date(Date.now() - 60_000);
  fs.utimesSync(file('stamp'), old, old);
  const initial = run();
  const initialFinal = read('final');
  if (initial.status !== 0 || initialFinal !== 'first') {
    evidence = { status: 'fail', detail: `Initial exit ${initial.status}, final=${JSON.stringify(initialFinal)}, stderr=${initial.stderr.trim()}` };
  } else {
    fs.unlinkSync(file('mid'));
    fs.writeFileSync(file('payload'), 'second');
    const rebuilt = run();
    const mid = read('mid');
    const final = read('final');
    evidence = {
      status: rebuilt.status === 0 && mid === 'second' && final === 'second' ? 'pass' : 'fail',
      detail: `After deleting mid, exit ${rebuilt.status}, regenerated mid=${JSON.stringify(mid)}, dependent final=${JSON.stringify(final)}`
    };
  }
} catch (error) {
  evidence = { status: 'infrastructure', detail: String(error) };
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(evidence));
