import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2]);
const root = mkdtempSync(join(tmpdir(), 'ninja-adjacent-'));
const entry = join(target, 'index.mjs');
let result;
try {
  function run(name, inputs) {
    // Separate fixtures keep the spaced control from supplying build state.
    const cwd = join(root, name);
    const manifest = [
      'rule stage', '  command = printf ready > $out',
      'rule copy', '  command = test -f header && test -f gate && cat $in > $out',
      'build header: stage', 'build gate: stage',
      'build out: copy ' + inputs, 'default out', ''
    ].join('\n');
    mkdirSync(cwd);
    writeFileSync(join(cwd, 'build.ninja'), manifest);
    writeFileSync(join(cwd, 'src'), 'payload\n');
    const child = spawnSync(process.execPath, [entry], { cwd, encoding: 'utf8', timeout: 5000 });
    if (child.error && child.error.code !== 'ETIMEDOUT') throw child.error;
    const out = join(cwd, 'out');
    return { exit: child.status, timeout: child.error?.code === 'ETIMEDOUT',
      content: existsSync(out) ? readFileSync(out, 'utf8') : null,
      diagnostic: child.stderr.trim() };
  }
  if (!existsSync(entry)) result = { status: 'fail', detail: 'Missing index.mjs entrypoint' };
  else {
    const spaced = run('spaced', 'src | header || gate');
    const compact = run('compact', 'src|header||gate');
    const ok = x => x.exit === 0 && x.content === 'payload\n';
    result = { status: ok(spaced) && ok(compact) ? 'pass' : 'fail', detail: JSON.stringify({ spaced, compact }) };
  }
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
