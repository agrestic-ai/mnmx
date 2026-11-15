import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-alias-review-'));
let result;
try {
  const cases = ['alias', 'alias/'];
  const observations = [];
  for (const [i, alias] of cases.entries()) {
    const output = 'child' + i;
    writeFileSync(join(cwd, 'build.ninja'),
      'rule make\n  command = echo built > $out\nbuild ' + output +
      ': make\nbuild ' + alias + ': phony ' + output + '\ndefault alias\n');
    const run = spawnSync(process.execPath, [entry], { cwd, encoding: 'utf8', timeout: 5000 });
    if (run.error) {
      result = { status: 'infrastructure', detail: String(run.error) };
      break;
    }
    let content = null;
    try { content = readFileSync(join(cwd, output), 'utf8').trim(); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    observations.push({ alias, exit: run.status, content, diagnostic: run.stderr.trim() });
  }
  result ??= {
    status: observations.every(o => o.exit === 0 && o.content === 'built') ? 'pass' : 'fail',
    detail: JSON.stringify(observations)
  };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
