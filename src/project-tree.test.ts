import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {projectTree} from './project-tree.ts';

test('graph#subprojects tree follows declared parent links and shows which projects can still run', t => {
  const repo = mkdtempSync(join(tmpdir(), 'mnmx-project-tree-'));
  t.after(() => rmSync(repo, {recursive:true, force:true}));
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args]);
  git('init', '-q');
  const define = (path: string, id: string, parent?: string, state = 'active') => {
    const controls = join(repo, path, 'mnmx');
    mkdirSync(controls, {recursive:true});
    writeFileSync(join(controls, 'loop.json'), JSON.stringify({version:1, bundle:'.', parent, outcome:id}));
    writeFileSync(join(controls, 'goals.json'), JSON.stringify([
      {id, statement:'Deliver ' + id, owner:'team:studio', state, nextReview:{on:'screening'}},
    ]));
  };
  define('.', 'studio');
  define('marketing', 'campaign', '..');
  define('engineering', 'release', '..');
  define('separate', 'other');
  define('separate/design', 'design', '..');
  writeFileSync(join(repo, '.gitignore'), 'ignored/\n');
  git('add', '.');
  define('marketing/media/trailer', 'trailer', '../..', 'finished');
  define('marketing/store-art', 'art', '..');
  define('ignored', 'draft', '..');

  const tree = projectTree(repo);
  assert.deepEqual(tree.children.map(p => p.project), ['engineering', 'marketing']);
  const marketing = tree.children[1]!;
  assert.equal(marketing.outcome?.statement, 'Deliver campaign');
  assert.deepEqual(marketing.children.map(p => [p.outcome?.id, p.active]), [['trailer', false], ['art', true]]);
  define('marketing', 'campaign', '..', 'stopped');
  const after = projectTree(repo);
  assert.equal(after.children[0]!.active, true);
  assert.equal(after.children[1]!.active, false);
  assert.ok(after.children[1]!.children.every(p => !p.active));
  const subtree = projectTree(join(repo, 'marketing'));
  assert.deepEqual(subtree.children.map(p => p.project), [join('media', 'trailer'), 'store-art']);
  // A root may already use the shared config to bind a supervised application decision.
  writeFileSync(join(repo, 'mnmx/loop.json'), JSON.stringify({version:1, bundle:'.',
    outcome:{goal:'studio', decisionId:'abc', config:'./mnmx.config.mjs'}}));
  assert.equal(projectTree(repo).outcome, null);
  assert.equal(projectTree(join(repo, 'marketing')).outcome?.id, 'campaign');
});
