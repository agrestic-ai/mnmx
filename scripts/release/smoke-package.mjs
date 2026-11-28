/** Exercise the published artifact, not source-tree imports or developer symlinks. */
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const temp = mkdtempSync(join(tmpdir(), 'mnmx-package-'));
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
  assert.match(run(npm, ['exec', '--offline', '--no', '--', 'mnmx', '--version'], consumer), new RegExp(version.replaceAll('.', '\\.')));
  assert.match(run(npm, ['exec', '--offline', '--no', '--', 'mnmx', '--help'], consumer), /check/);
  run(process.execPath, ['--input-type=module', '-e', 'import {Engine, goal} from "@mnmx/engine"; if(typeof Engine!=="function" || typeof goal!=="function") process.exit(1);'], consumer);
  run(process.execPath, ['--input-type=module', '-e', `
    import { readFileSync } from 'node:fs';
    import { agent } from '@mnmx/engine';
    import { defineVisualLanguage, mnmxVisualLanguage, visualLanguageGoal, crispAnalyticalAmericanEnglish, errorsHumane, testsFaithful } from '@mnmx/engine/stdlib';
    const reviewer = agent({ id: 'reviewer', model: 'local', prompt: 'review.md' });
    readFileSync(testsFaithful(reviewer).criteria.prompt, 'utf8');
    readFileSync(errorsHumane(reviewer).criteria.prompt, 'utf8');
    const house = defineVisualLanguage({ extends: mnmxVisualLanguage, id: 'design.house', name: 'House', tokens: { accent: '#245746' } });
    readFileSync(visualLanguageGoal(house, reviewer).criteria.prompt, 'utf8');
    readFileSync(crispAnalyticalAmericanEnglish(reviewer).criteria.prompt, 'utf8');
  `], consumer);
  writeFileSync(join(consumer, 'types.mts'), `
    import { goal, type Goal } from "@mnmx/engine";
    import { acceptanceWithExamples, compatibilitySlice, demonstratedGoal } from "@mnmx/engine/stdlib";
    const acceptance = { start: acceptanceWithExamples("It starts.", [{ scenario: "Fresh install", result: "Ready" }]) };
    const owned = goal.with({ owner: "op:dev", nextReview: { on: "change" } });
    const boot: Goal = owned(demonstratedGoal({ id: "boot", acceptance }));
    const bundle = compatibilitySlice({ project: "app", scope: "README.md", focus: "Startup",
      owner: "op:dev", nextReview: { on: "change" }, goals: [{ id: "boot", acceptance }] });
    const goals: Goal[] = bundle.goals.map(spec => goal(spec));
  `);
  run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--module', 'NodeNext', '--target', 'ES2023', '--types', 'node', '--typeRoots', join(root, 'node_modules/@types'), join(consumer, 'types.mts')], consumer);
  // This directory has no installed engine: npm exec must resolve the package and bin itself.
  const standalone = join(temp, 'standalone');
  mkdirSync(standalone);
  run('git', ['init', '--quiet'], standalone);
  run('git', ['-c','user.name=Pilot','-c','user.email=pilot@example.invalid','commit','--allow-empty','-qm','initial'], standalone);
  run(npm, ['exec', '--offline', '--yes', `--package=${tarball}`, '--', 'mnmx', 'init'], standalone);
  const read = run(npm, ['exec', '--offline', '--yes', `--package=${tarball}`, '--', 'mnmx', 'read', 'demo'], standalone);
  assert.equal(JSON.parse(read).goal.id, 'demo');
  const repeated = spawnSync(npm, ['exec', '--offline', '--yes', `--package=${tarball}`, '--', 'mnmx', 'init'], {cwd: standalone, env, encoding: 'utf8'});
  assert.notEqual(repeated.status, 0, 'init must refuse to overwrite a project');
  // Exercise the shipped collector against a fixed provider response and a real Git history.
  if (process.platform !== 'win32') {
    const bin = join(consumer, 'node_modules/.bin');
    const script = join(consumer, 'node_modules/@mnmx/engine/examples/pilot/observe-github.sh');
    const state = join(temp, 'ci-state');
    run(join(bin, 'mnmx'), ['pilot', 'init', state], standalone);
    const start = run('git', ['rev-parse', 'HEAD'], standalone).trim();
    run('git', ['-c', 'user.name=Pilot', '-c', 'user.email=pilot@example.invalid', 'commit', '--allow-empty', '-qm', 'next'], standalone);
    const sha = run('git', ['rev-parse', 'HEAD'], standalone).trim();
    writeFileSync(join(bin, 'gh'), '#!/bin/sh\n[ "$1" = api ] || exit 9\nprintf "%s" "$PILOT_TEST_ROW"\n', { mode: 0o755 });
    const collectorEnv = { ...env, PATH: bin + ':' + env.PATH };
    const states = [
      ['', 'missing-ci.yml', 'unknown'],
      [[123, 1, 'in_progress', 'pending', sha].join('\t'), 'gh-123-1-pending', 'unknown'],
      [[123, 1, 'completed', 'failure', sha].join('\t'), 'gh-123-1', 'fail'],
      [[123, 2, 'completed', 'success', sha].join('\t'), 'gh-123-2', 'pass'],
    ];
    for (const [row, runId, verdict] of states) {
      const receipt = execFileSync('bash', [script, state, standalone, 'owner/project', 'ci.yml', 'main', start, sha],
        { cwd: standalone, encoding: 'utf8', env: { ...collectorEnv, PILOT_TEST_ROW: row } });
      assert.equal(JSON.parse(receipt).verdict, verdict);
      const replay = run(join(bin, 'mnmx'), ['pilot', 'replay', join(state, 'audit.git'),
        join(state, 'public.json'), 'pilot.ci', sha, runId], standalone);
      assert.equal(JSON.parse(replay).verdict, verdict);
    }
  }
  console.log('Packed package: library import, TypeScript declarations, installed CLI and standalone npx initialization pass.');
} finally {
  rmSync(temp, {recursive: true, force: true});
}
