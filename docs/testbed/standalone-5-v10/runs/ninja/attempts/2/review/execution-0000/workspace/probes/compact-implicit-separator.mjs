import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const entrypoint = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-implicit-'));
let result;
try {
  writeFileSync(join(cwd, 'build.ninja'), [
    'rule copy',
    '  command = cat $in > $out',
    'build spaced: copy src | header',
    'build compact: copy src|header',
    '',
  ].join('\n'));
  writeFileSync(join(cwd, 'src'), 'source payload\n');
  writeFileSync(join(cwd, 'header'), 'excluded header payload\n');

  const observations = ['spaced', 'compact'].map(target => {
    const run = spawnSync(process.execPath, [entrypoint, target], {
      cwd, encoding: 'utf8', timeout: 8000, maxBuffer: 256 * 1024,
    });
    if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
    const output = join(cwd, target);
    return {
      target, exit: run.status, timedOut: run.error?.code === 'ETIMEDOUT',
      signal: run.signal, content: existsSync(output) ? readFileSync(output, 'utf8') : null,
      diagnostic: run.stderr.trim(),
    };
  });
  result = {
    status: observations.every(x => x.exit === 0 && x.content === 'source payload\n') ? 'pass' : 'fail',
    detail: JSON.stringify(observations),
  };
} catch (error) {
  result = {status: 'infrastructure', detail: String(error)};
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
console.log(JSON.stringify(result));
