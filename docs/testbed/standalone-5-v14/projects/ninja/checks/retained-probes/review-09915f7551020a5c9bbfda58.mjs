import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function check() {
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing index.mjs' };
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-multi-phony-'));
  try {
    const write = (name, data) => writeFileSync(join(cwd, name), data);
    const read = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
    write('present', 'existing file');
    write('control', 'existing file');
    write('build.ninja', [
      'rule record',
      "  command = printf 'ran\\n' >> $out",
      'build present absent: phony',
      'build control: phony',
      'build stable: record control',
      'build forced: record absent',
      'default stable forced',
      '',
    ].join('\n'));
    const runs = [];
    for (let i = 0; i < 2; i++) {
      const result = spawnSync(process.execPath, [entry], { cwd, encoding: 'utf8', timeout: 10000 });
      if (result.error) throw result.error;
      runs.push({ exit: result.status, stable: read('stable'), forced: read('forced'), absent: read('absent'), diagnostic: result.stderr.trim() });
    }
    const [first, second] = runs;
    const pass = runs.every(run => run.exit === 0 && run.stable === 'ran\n' && run.absent === null)
      && first.forced === 'ran\n' && second.forced === 'ran\nran\n';
    return { status: pass ? 'pass' : 'fail', detail: JSON.stringify(runs) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

try {
  console.log(JSON.stringify(check()));
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
}
