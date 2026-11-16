import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = join(resolve(process.argv[2]), 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-sibling-mtime-'));
let result;
try {
  const run = () => spawnSync(process.execPath, [entry], {
    cwd, encoding: 'utf8', timeout: 8000,
  });
  const read = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
  const outcome = (status, detail) => ({ status, detail });
  if (!existsSync(entry)) {
    result = outcome('fail', 'Missing index.mjs');
  } else {
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule pair',
      '  command = touch -t 202001010000 a && touch -t 202001030000 b',
      'rule consumer',
      '  command = echo ran >> final && touch -t 202001020000 final',
      'build a b: pair',
      'build final: consumer a',
      'default final',
      '',
    ].join('\n'));
    const initial = run();
    const first = read('final');
    if (initial.error) {
      result = outcome('infrastructure', initial.error.message);
    } else if (initial.status !== 0 || first !== 'ran\n' ||
               !existsSync(join(cwd, 'a')) || !existsSync(join(cwd, 'b'))) {
      result = outcome('fail', `Initial exit ${initial.status}, final=${JSON.stringify(first)}, stderr=${initial.stderr}`);
    } else {
      const repeat = run();
      const after = read('final');
      const detail = `Initial final=${JSON.stringify(first)}. Unchanged rebuild exit ${repeat.status}, final=${JSON.stringify(after)}. Only a is an input of final and a is older than final. b is newer than final.`;
      result = repeat.error ? outcome('infrastructure', repeat.error.message)
        : outcome(repeat.status === 0 && after === first ? 'pass' : 'fail', detail);
    }
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
