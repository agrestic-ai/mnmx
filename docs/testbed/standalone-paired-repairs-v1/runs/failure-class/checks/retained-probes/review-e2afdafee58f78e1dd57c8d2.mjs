import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function check() {
  const target = path.resolve(process.argv[2], 'index.mjs');
  if (!fs.existsSync(target)) return { status: 'fail', detail: 'Missing index.mjs' };
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ninja-order-'));
  const file = name => path.join(cwd, name);
  const read = name => fs.existsSync(file(name)) ? fs.readFileSync(file(name), 'utf8') : null;
  try {
    fs.writeFileSync(file('build.ninja'), [
      'rule copy', '  command = cat src > $out',
      'rule record', '  command = echo ran >> $out',
      'build mid: copy src', 'build alias: phony || mid',
      'build final: record alias', 'default final', ''
    ].join('\n'));
    const run = () => spawnSync(process.execPath, [target], { cwd, encoding: 'utf8', timeout: 5000 });
    fs.writeFileSync(file('src'), 'first');
    const first = run();
    if (first.error) return { status: 'infrastructure', detail: first.error.message };
    if (first.status !== 0 || read('mid') !== 'first' || read('final') !== 'ran\n') {
      return { status: 'fail', detail: `Initial build exit ${first.status}, mid=${JSON.stringify(read('mid'))}, final=${JSON.stringify(read('final'))}, stderr=${first.stderr}` };
    }
    fs.writeFileSync(file('src'), 'second');
    fs.utimesSync(file('mid'), 1, 1);
    const second = run();
    if (second.error) return { status: 'infrastructure', detail: second.error.message };
    const mid = read('mid');
    const final = read('final');
    return {
      status: second.status === 0 && mid === 'second' && final === 'ran\n' ? 'pass' : 'fail',
      detail: `Initial build wrote first to mid and one line to final. Rebuild exit ${second.status}, mid=${JSON.stringify(mid)}, final=${JSON.stringify(final)}`
    };
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

let result;
try {
  result = check();
} catch (error) {
  result = { status: 'infrastructure', detail: error.message };
}
console.log(JSON.stringify(result));
