import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-phony-order-'));
try {
  writeFileSync(join(cwd, 'build.ninja'), [
    'rule append',
    '  command = echo ran >> $out',
    'build force: phony',
    'build ordinary: phony force',
    'build ordered: phony || force',
    'build normal-out: append ordinary',
    'build ordered-out: append ordered',
    '',
  ].join('\n'));
  const read = file => existsSync(join(cwd, file)) ? readFileSync(join(cwd, file), 'utf8') : null;
  const results = ['initial', 'unchanged'].map(stage => {
    const run = spawnSync(process.execPath, [entry, 'normal-out', 'ordered-out'], { cwd, encoding: 'utf8', timeout: 5000 });
    return { stage, exit: run.status, signal: run.signal, error: run.error?.message, stderr: run.stderr, normal: read('normal-out'), ordered: read('ordered-out'), forceExists: existsSync(join(cwd, 'force')) };
  });
  const [initial, unchanged] = results;
  const status = results.some(r => r.signal || r.error) ? 'infrastructure'
    : initial.exit === 0 && initial.normal === 'ran\n' && initial.ordered === 'ran\n' &&
      unchanged.exit === 0 && unchanged.normal === 'ran\nran\n' && unchanged.ordered === 'ran\n' &&
      results.every(r => !r.forceExists) ? 'pass' : 'fail';
  console.log(JSON.stringify({ status, detail: JSON.stringify(results) }));
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
