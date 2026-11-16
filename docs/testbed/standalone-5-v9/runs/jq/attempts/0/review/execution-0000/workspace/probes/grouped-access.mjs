import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

function run(target) {
  if (!target) return { status: 'infrastructure', detail: 'Missing target directory argument' };
  const entrypoint = join(resolve(target), 'index.mjs');
  if (!existsSync(entrypoint)) return { status: 'fail', detail: 'Missing index.mjs' };
  const cwd = mkdtempSync(join(tmpdir(), 'jq-grouped-access-'));
  try {
    const observations = [];
    let passed = true;
    const input = '{"items":[4,9]}';
    for (const filter of ['.["items"][-1]', '.["items"][(-1)]', '.[("items")][-1]']) {
      const result = spawnSync(process.execPath, [entrypoint, '-c', filter], {
        cwd, input, encoding: 'utf8', timeout: 5000,
      });
      if (result.error && result.error.code !== 'ETIMEDOUT') {
        return { status: 'infrastructure', detail: String(result.error) };
      }
      let values;
      if (result.status === 0) {
        const lines = result.stdout.trim().split('\n').filter(Boolean);
        try {
          values = lines.map(line => JSON.parse(line));
        } catch (error) {
          if (!(error instanceof SyntaxError)) throw error;
        }
      }
      passed &&= result.status === 0 && isDeepStrictEqual(values, [9]);
      observations.push({
        filter, exit: result.status, signal: result.signal,
        stdout: result.stdout, stderr: result.stderr,
      });
    }
    return {
      status: passed ? 'pass' : 'fail',
      detail: JSON.stringify({ input, expectedValuesPerFilter: [9], observations }),
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

console.log(JSON.stringify(run(process.argv[2])));
