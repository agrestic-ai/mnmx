import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');

function build(stage, dependencyList) {
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-separators-'));
  try {
    writeFileSync(join(cwd, 'build.ninja'),
      'rule copy\n  command = cat $in > $out\nbuild out: copy ' + dependencyList + '\n');
    for (const [file, contents] of Object.entries({
      src: 'explicit\n', extra: 'implicit\n', order: 'order-only\n',
    })) {
      writeFileSync(join(cwd, file), contents);
    }
    const result = spawnSync(process.execPath, [entry, 'out'], {
      cwd, encoding: 'utf8', timeout: 5000,
    });
    const output = join(cwd, 'out');
    return {
      stage, exit: result.status, signal: result.signal,
      error: result.error?.code ?? null, stderr: result.stderr,
      content: existsSync(output) ? readFileSync(output, 'utf8') : null,
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

try {
  if (!existsSync(entry)) {
    console.log(JSON.stringify({ status: 'fail', detail: 'Missing index.mjs' }));
  } else {
    const runs = [build('spaced control', 'src | extra || order')];
    const passed = run => run.exit === 0 && run.content === 'explicit\n';
    if (passed(runs[0])) {
      runs.push(build('adjacent separators', 'src|extra||order'));
    }
    const status = runs.some(run => run.error || run.signal) ? 'infrastructure'
      : runs.length === 2 && runs.every(passed) ? 'pass' : 'fail';
    console.log(JSON.stringify({ status, detail: JSON.stringify(runs) }));
  }
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
}
