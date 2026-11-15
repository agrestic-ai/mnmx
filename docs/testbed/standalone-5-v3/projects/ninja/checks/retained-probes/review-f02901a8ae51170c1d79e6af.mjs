import {mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const fixture = mkdtempSync(join(tmpdir(), 'ninja-variable-'));
let result;
try {
  const manifest = [
    '__proto__ = global',
    'rule emit',
    '  command = echo ${__proto__} > $out',
    'build global-output: emit',
    'build edge-output: emit',
    '  __proto__ = local',
    'default global-output edge-output',
    '',
  ].join('\n');
  writeFileSync(join(fixture, 'build.ninja'), manifest);
  const entry = resolve(process.argv[2], 'index.mjs');
  const child = spawnSync(process.execPath, [entry], {cwd: fixture, encoding:'utf8', timeout:5000});
  if (child.error) throw child.error;
  const output = name => {
    const file = join(fixture, name);
    return existsSync(file) ? readFileSync(file, 'utf8').trim() : null;
  };
  const global = output('global-output');
  const edge = output('edge-output');
  result = {
    status: child.status === 0 && global === 'global' && edge === 'local' ? 'pass' : 'fail',
    detail: `Exit ${child.status}; global-output=${JSON.stringify(global)}, edge-output=${JSON.stringify(edge)}. ${child.stderr.trim()}`,
  };
} catch (error) {
  result = {status:'infrastructure', detail:String(error)};
} finally {
  rmSync(fixture, {recursive:true, force:true});
}
console.log(JSON.stringify(result));
