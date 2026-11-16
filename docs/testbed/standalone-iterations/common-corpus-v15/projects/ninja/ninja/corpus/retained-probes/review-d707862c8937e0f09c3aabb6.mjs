import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

let cwd;
let result;
try {
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) {
    result = {status:'fail', detail:'Missing CLI entrypoint index.mjs'};
  } else {
    cwd = mkdtempSync(join(tmpdir(), 'ninja-nested-output-'));
    const output = '.ninja-local-build-state/result';
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule create',
      "  command = mkdir -p $dir && printf 'payload' > $out",
      'build control/result: create',
      '  dir = control',
      'build ' + output + ': create',
      '  dir = ' + dirname(output),
      '',
    ].join('\n'));
    const runs = [];
    for (const target of ['control/result', output]) {
      const child = spawnSync(process.execPath, [entry, target], {cwd, encoding:'utf8', timeout:10000});
      const stage = {target, exit:child.status, signal:child.signal, stderr:child.stderr, error:child.error?.code};
      runs.push(stage);
      if (child.error || child.signal) {
        result = {status:'infrastructure', detail:JSON.stringify(runs)};
        break;
      }
      const artifact = join(cwd, target);
      stage.content = existsSync(artifact) ? readFileSync(artifact,'utf8') : null;
      if (stage.exit !== 0 || stage.content !== 'payload') {
        result = {status:'fail', detail:JSON.stringify(runs)};
        break;
      }
    }
    result ??= {status:'pass', detail:JSON.stringify(runs)};
  }
} catch (error) {
  result = {status:'infrastructure', detail:String(error)};
} finally {
  if (cwd) rmSync(cwd, {recursive:true, force:true});
}
console.log(JSON.stringify(result));
