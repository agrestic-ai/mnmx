/** Exercise the published artifact, not source-tree imports or developer symlinks. */
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const temp = mkdtempSync(join(tmpdir(), 'agrestic-package-'));
const env = {...process.env, npm_config_cache: join(temp, 'cache')};
const run = (cmd, args, cwd) => execFileSync(cmd, args, {cwd, env, encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024});
try {
  const [packed] = JSON.parse(run(npm, ['pack', '--ignore-scripts', '--json', '--pack-destination', temp], root));
  const tarball = join(temp, packed.filename);
  const consumer = join(temp, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({private: true, type: 'module'}));
  run(npm, ['install', '--offline', '--no-audit', '--no-fund', tarball], consumer);
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  assert.match(run(npm, ['exec', '--offline', '--no', '--', 'agrestic', '--version'], consumer), new RegExp(version.replaceAll('.', '\\.')));
  assert.match(run(npm, ['exec', '--offline', '--no', '--', 'agrestic', '--help'], consumer), /check/);
  run(process.execPath, ['--input-type=module', '-e', 'import {Engine, goal} from "@agrestic/engine"; if(typeof Engine!=="function" || typeof goal!=="function") process.exit(1);'], consumer);
  writeFileSync(join(consumer, 'types.mts'), 'import {goal, type Goal} from "@agrestic/engine"; const g: Goal = goal({id:"app", statement:"It works", owner:"op:dev", nextReview:{on:"change"}}); console.log(g.id);\n');
  run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--module', 'NodeNext', '--target', 'ES2023', '--types', 'node', '--typeRoots', join(root, 'node_modules/@types'), join(consumer, 'types.mts')], consumer);
  // This directory has no installed engine: npm exec must resolve the package and bin itself.
  const standalone = join(temp, 'standalone');
  mkdirSync(standalone);
  run(npm, ['exec', '--offline', '--yes', `--package=${tarball}`, '--', 'agrestic', 'init'], standalone);
  const read = run(npm, ['exec', '--offline', '--yes', `--package=${tarball}`, '--', 'agrestic', 'read', 'demo'], standalone);
  assert.equal(JSON.parse(read).goal.id, 'demo');
  const repeated = spawnSync(npm, ['exec', '--offline', '--yes', `--package=${tarball}`, '--', 'agrestic', 'init'], {cwd: standalone, env, encoding: 'utf8'});
  assert.notEqual(repeated.status, 0, 'init must refuse to overwrite a project');
  console.log('Packed package: library import, TypeScript declarations, installed CLI and standalone npx initialization pass.');
} finally {
  rmSync(temp, {recursive: true, force: true});
}
