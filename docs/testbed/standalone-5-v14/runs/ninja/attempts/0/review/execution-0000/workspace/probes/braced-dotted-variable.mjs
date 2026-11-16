import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-dotted-'));
try {
  const scenarios = [
    { stage: 'ordinary binding control', name: 'stem', output: 'control' },
    { stage: 'braced dotted global and edge override', name: 'stem.ext', output: 'dotted' },
  ];
  const results = scenarios.map(({ stage, name, output }) => {
    const manifest = [
      name + ' = global',
      'rule write',
      '  command = echo ${' + name + '} > $out',
      'build ' + output + ': write',
      'build ' + output + '-override: write',
      '  ' + name + ' = local',
    ].join('\n') + '\n';
    const file = output + '.ninja';
    writeFileSync(join(cwd, file), manifest);
    const run = spawnSync(process.execPath, [entry, '-f', file], { cwd, encoding: 'utf8', timeout: 5000 });
    const read = file => existsSync(join(cwd, file)) ? readFileSync(join(cwd, file), 'utf8').trim() : null;
    return { stage, exit: run.status, signal: run.signal, error: run.error?.message, stderr: run.stderr, values: [read(output), read(output + '-override')] };
  });
  const status = results.some(r => r.signal || r.error) ? 'infrastructure'
    : results.every(r => r.exit === 0 && r.values[0] === 'global' && r.values[1] === 'local') ? 'pass' : 'fail';
  console.log(JSON.stringify({ status, detail: JSON.stringify(results) }));
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
