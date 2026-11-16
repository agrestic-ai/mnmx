import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'jq-brackets-'));
const input = '{"items":[{"name":"first"},{"name":"last"}]}';
const expected = ['first', 'last', null];
const cases = [
  '[.items[0]["name"], .items[-1]["name"], .items[2]]',
  '[.items.[0].["name"], .items.[-1].["name"], .items.[2]]',
];

let result;
try {
  const observations = cases.map(filter => {
    const run = spawnSync(process.execPath, [entry, '-c', filter], {
      cwd, input, encoding: 'utf8', timeout: 5000,
    });
    let output;
    try {
      output = JSON.parse(run.stdout);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    return {
      filter, exit: run.status, signal: run.signal, stdout: run.stdout,
      stderr: run.stderr, runnerError: run.error?.code,
      matches: run.status === 0 && isDeepStrictEqual(output, expected),
    };
  });
  const infrastructure = observations.some(run => run.runnerError && run.runnerError !== 'ETIMEDOUT');
  result = {
    status: infrastructure ? 'infrastructure' : observations.every(run => run.matches) ? 'pass' : 'fail',
    detail: JSON.stringify({ input, expected, observations }),
  };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
