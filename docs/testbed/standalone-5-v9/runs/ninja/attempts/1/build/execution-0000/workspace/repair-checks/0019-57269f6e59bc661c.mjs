import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const cwd = mkdtempSync(join(tmpdir(), 'ninja-review-'));
const entry = resolve(process.argv[2], 'index.mjs');
const file = name => join(cwd, name);
const run = () => {
  const result = spawnSync(process.execPath, [entry, 'out'], {
    cwd, encoding: 'utf8', timeout: 5000
  });
  if (result.error && result.error.code !== 'ETIMEDOUT') throw result.error;
  return {
    exit: result.status, signal: result.signal,
    diagnostic: result.stderr.trim(),
    lines: existsSync(file('out')) ? readFileSync(file('out'), 'utf8').trim().split('\n').length : 0
  };
};
const setTime = (name, time) => utimesSync(file(name), time, time);
let evidence;
try {
  writeFileSync(file('build.ninja'), "rule consume\n  command = echo ran >> out\nrule pair\n  command = touch a b\nbuild a b: pair source\nbuild alias: phony b\nbuild out: consume alias\n");
  writeFileSync(file('source'), '');
  setTime('source', Math.floor(Date.now() / 1000) - 90);
  const first = run();
  const steady = run();
  const now = Math.floor(Date.now() / 1000);
  setTime('out', now - 30);
  setTime('b', now - 50);
  setTime('a', now - 10);
  const changed = run();
  evidence = {
    status: [first, steady, changed].every(r => r.exit === 0) &&
      first.lines === 1 && steady.lines === 1 && changed.lines === 1 ? 'pass' : 'fail',
    detail: JSON.stringify({ first, steady, changed })
  };
} catch (error) {
  evidence = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(evidence));
