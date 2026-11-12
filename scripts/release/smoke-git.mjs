/** Verify npm's actual Git dependency preparation from source without dist/. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, cpSync, writeFileSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const temp = mkdtempSync(join(tmpdir(), 'agrestic-git-install-'));
const repo = join(temp, 'repository'), consumer = join(temp, 'consumer');
const run = (command, args, cwd) => execFileSync(command, args, {cwd, encoding: 'utf8', timeout: 180000, maxBuffer: 8 * 1024 * 1024});
try {
  mkdirSync(repo); mkdirSync(consumer);
  for (const name of ['src', 'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.build.json', 'README.md', 'LICENSE', 'skills']) {
    cpSync(join(root, name), join(repo, name), {recursive: true});
  }
  mkdirSync(join(repo, 'scripts'));
  cpSync(join(root, 'scripts/build.mjs'), join(repo, 'scripts/build.mjs'));
  mkdirSync(join(repo, 'docs'));
  for (const name of ['design.md', 'harness.md', 'cli.md']) cpSync(join(root, 'docs', name), join(repo, 'docs', name));
  run('git', ['init', '--quiet'], repo);
  run('git', ['add', '.'], repo);
  run('git', ['-c', 'user.name=Package test', '-c', 'user.email=package-test@example.invalid', 'commit', '--quiet', '-m', 'Source-only package fixture'], repo);
  assert(!existsSync(join(repo, 'dist')), 'Fixture must require a build');
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({private: true, type: 'module'}));
  run(npm, ['install', '--no-audit', '--no-fund', `git+${pathToFileURL(repo).href}`], consumer);
  assert(existsSync(join(consumer, 'node_modules/@agrestic/engine/dist/cli.js')));
  assert.match(run(npm, ['exec', '--offline', '--no', '--', 'agrestic', '--help'], consumer), /Usage: agrestic/);
  run(process.execPath, ['--input-type=module', '-e', 'import {Engine} from "@agrestic/engine"; if(typeof Engine!=="function") process.exit(1);'], consumer);
  console.log('Source-only Git dependency: prepare built the library, declarations and working CLI.');
} finally {
  rmSync(temp, {recursive: true, force: true});
}
