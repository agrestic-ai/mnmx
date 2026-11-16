import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function check() {
  if (!process.argv[2]) return {status: 'infrastructure', detail: 'Missing target directory argument'};
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) return {status: 'fail', detail: 'Target has no index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'jq-index-review-'));
  try {
    const input = '[{"score":7},{"score":12}]';
    const observations = [];
    let pass = true;
    for (const filter of ['.[-1].score', '.[(-1)].score']) {
      const run = spawnSync(process.execPath, [entry, '-c', filter], {
        cwd, input, encoding: 'utf8', timeout: 4000,
      });
      if (run.error && run.error.code !== 'ETIMEDOUT') {
        return {status: 'infrastructure', detail: run.error.message};
      }
      let value;
      try { value = JSON.parse(run.stdout); } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      pass &&= run.status === 0 && value === 12;
      observations.push({filter, exit: run.status, signal: run.signal, stdout: run.stdout, stderr: run.stderr});
    }
    return {status: pass ? 'pass' : 'fail', detail: JSON.stringify({input, expected: 12, observations})};
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

try {
  console.log(JSON.stringify(check()));
} catch (error) {
  console.log(JSON.stringify({status: 'infrastructure', detail: String(error)}));
}
