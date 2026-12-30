import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
const run = (...args) => spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});

test('--help after any command prints the help', () => {
  for (const args of [['loop','--help'],['loop','start','-h'],['critique','--help']]) {
    const result = run(...args);
    assert.equal(result.status,0);
    assert.match(result.stdout,/^Usage:/);
  }
});

test('an unknown option prints one plain line instead of a stack trace', () => {
  const result = run('loop','--bogus');
  assert.equal(result.status,2);
  assert.equal(result.stderr.trim(),"Unknown option '--bogus'. See npx --no-install mnmx-harness --help.");
});
