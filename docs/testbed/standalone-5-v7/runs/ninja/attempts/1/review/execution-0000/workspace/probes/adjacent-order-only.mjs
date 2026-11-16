import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const separator = '||';
const root = mkdtempSync(join(tmpdir(), 'ninja-separator-'));
function run(spaced) {
  const manifest = join(root, spaced ? 'spaced.ninja' : 'adjacent.ninja');
  const line = spaced ? 'src ' + separator + ' header' : 'src' + separator + 'header';
  rmSync(join(root, 'out'), { force: true });
  writeFileSync(manifest, 'rule copy\n  command = cp $in $out\nbuild out: copy ' + line + '\n');
  const result = spawnSync(process.execPath, [entry, '-f', basename(manifest)], {
    cwd: root, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL',
  });
  return {
    line, exit: result.status, signal: result.signal, error: result.error?.code,
    diagnostic: (result.stderr ?? '').trim(),
    output: existsSync(join(root, 'out')) ? readFileSync(join(root, 'out'), 'utf8') : null,
  };
}

let result;
try {
  if (!existsSync(entry)) result = { status: 'fail', detail: 'Missing index.mjs' };
  else {
    writeFileSync(join(root, 'src'), 'payload\n');
    writeFileSync(join(root, 'header'), 'different payload\n');
    const control = run(true);
    const adjacent = run(false);
    const succeeded = step => step.exit === 0 && step.output === 'payload\n';
    const toolError = step => step.error && step.error !== 'ETIMEDOUT';
    const status = [control, adjacent].some(toolError) ? 'infrastructure' :
      succeeded(control) && succeeded(adjacent) ? 'pass' : 'fail';
    result = { status, detail: JSON.stringify({ control, adjacent }) };
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
