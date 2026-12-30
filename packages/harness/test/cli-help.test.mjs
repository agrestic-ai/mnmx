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

test('a misplaced check explains which command to use in both terminal and JSON output', () => {
  const args = ['loop','start','missing.json','--supervised','--check'];
  const plain = run(...args);
  assert.equal(plain.status,2);
  assert.equal(plain.stdout,'');
  assert.match(plain.stderr.trim(), /^Error: --check.*loop doctor.*$/);
  const json = run('--json',...args);
  assert.equal(json.status,2);
  assert.equal(json.stderr,'');
  const events = json.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(events.map(e => e.type),['started','error']);
  assert.equal('Error: '+events[1].error,plain.stderr.trim());
});
