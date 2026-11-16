import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const target = path.resolve(process.argv[2], 'index.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ninja-separators-'));
const trials = [];
let status = 'pass';
try {
  for (const [label, inputs] of [
    ['control', 'src | header || stamp'],
    ['compact implicit', 'src|header || stamp'],
    ['compact order-only', 'src | header||stamp'],
  ]) {
    const cwd = path.join(dir, String(trials.length));
    fs.mkdirSync(cwd);
    for (const [name, content] of [['src', 'payload'], ['header', 'header'], ['stamp', 'stamp']]) {
      fs.writeFileSync(path.join(cwd, name), content);
    }
    fs.writeFileSync(path.join(cwd, 'build.ninja'),
      'rule copy\n  command = cp $in $out\nbuild out: copy ' + inputs + '\n');
    const run = spawnSync(process.execPath, [target], {cwd, encoding:'utf8', timeout:5000});
    if (run.error && run.error.code !== 'ETIMEDOUT') {
      status = 'infrastructure';
      trials.push({label, error:run.error.message});
      break;
    }
    const file = path.join(cwd, 'out');
    const output = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    trials.push({label, exit:run.status, signal:run.signal, output, diagnostic:(run.stderr || '').trim()});
    if (run.status !== 0 || output !== 'payload') status = 'fail';
  }
} finally {
  fs.rmSync(dir, {recursive:true, force:true});
}
console.log(JSON.stringify({status, detail:JSON.stringify(trials)}));
