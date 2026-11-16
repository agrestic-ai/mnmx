import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = join(resolve(process.argv[2]), 'index.mjs');
function check() {
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing index.mjs' };
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-phony-order-'));
  try {
    const run = (...args) => {
      const result = spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8', timeout: 10000 });
      if (result.error) throw result.error;
      return { exit: result.status, signal: result.signal, diagnostic: result.stderr.trim() };
    };
    const read = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule stage',
      '  command = printf stage > $out',
      'rule finish',
      "  command = test -f stage && printf 'ran\\n' >> $out",
      'build stage: stage',
      'build alias: phony || stage',
      'build out: finish alias',
      'default out',
      '',
    ].join('\n'));
    const initial = run();
    const first = { stage: read('stage'), out: read('out') };
    const unchanged = run();
    const second = read('out');
    if (initial.exit !== 0 || unchanged.exit !== 0 || first.stage !== 'stage' || first.out !== 'ran\n' || second !== 'ran\n') {
      return { status: 'fail', detail: JSON.stringify({ initial, first, unchanged, second }) };
    }
    unlinkSync(join(cwd, 'stage'));
    const rebuild = run();
    const stage = read('stage');
    const out = read('out');
    return {
      status: rebuild.exit === 0 && stage === 'stage' && out === 'ran\n' ? 'pass' : 'fail',
      detail: JSON.stringify({ initial, first, unchanged, second, rebuild, stage, out }),
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
try {
  console.log(JSON.stringify(check()));
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
}
