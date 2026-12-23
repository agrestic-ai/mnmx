import { it } from 'node:test';
import assert from 'node:assert/strict';
import { goal, type Goal, type GoalContext, GoalGraph, resolveContext, ContextResolutionError, verify } from './index.ts';
import { rig } from './testing/fixture.ts';
const define = goal.with({ owner: 'op:ana', nextReview: { on: 'review' } });
const group = { goal: 'company', id: 'commercial' };
const grant = { goal: 'company', id: 'research' };
function company(): Goal[] {
  return [
    define({ id: 'profit', statement: 'Company profitability' }),
    define({ id: 'learning', statement: 'Learn what customers need', serves: ['profit'] }),
    define({ id: 'safety', statement: 'Safe work', hold: { min: 1 }, measure: { from: 'artifact:safety', version: 1, unit: 'score', value: (n: number) => n } }),
    define({ id: 'company', statement: 'Build a sustainable business', context: {
      groups: [{ id: 'commercial', priorities: [{ goal: 'profit', scope: 'company' }] }],
      grants: [{ id: 'research', group, to: { goal: 'research', owner: 'op:ana' }, because: 'Invest in learning', redelegate: true }],
    } }),
    define({ id: 'research', statement: 'Research', context: { parent: 'company', adjustments: [{ group, using: grant, priorities: [{ goal: 'learning', scope: 'research' }], because: 'Learning supports future profitability' }] } }),
    define({ id: 'experiment', statement: 'Experiment', workspace: 'checkout', context: { parent: 'research' } }),
  ];
}
function changeContext(goals: Goal[], id: string, patch: Partial<GoalContext>) {
  return goals.map(g => g.id === id ? { ...g, context: { ...g.context, ...patch } } : g);
}
it('inherits scoped intent with explicit delegation and permits unprofitable work [graph#context]', async () => {
  const r = rig(company());
  const view = await r.engine.read('experiment');
  assert.deepEqual(view.context!.groups[0]!.priorities.map(p => [p.goal, p.scope]), [['learning', 'research']]);
  assert.equal(view.context!.groups[0]!.original[0]!.scope, 'company');
  assert.equal(view.context!.groups[0]!.adjustments[0]!.because, 'Learning supports future profitability');
  assert.deepEqual(r.engine.resolve('experiment').obligations, []);
  const out = await r.engine.submit({ goal: 'experiment', requestId: 'loss', base: r.base, change: { files: { 'profit': '-100' } }, actor: r.who.ana, why: 'Pay for learning' });
  assert.equal(out.kind, 'land'); assert.equal(out.records[0]!.context!.hash, view.context!.hash);
  assert.equal(verify(out.records[0]!, r.who.keys.verify), true);
  assert.equal(verify({ ...out.records[0]!, context: { ...view.context!, hash: 'bad' } }, r.who.keys.verify), false);
});
it('rejects forged, missing, wrong-owner and widening adjustments atomically [graph#context]', () => {
  const r = rig(company()); const original = r.engine.graph;
  const variants = [
    changeContext(company(), 'company', { grants: [] }),
    changeContext(company(), 'experiment', { adjustments: [{ group, using: grant, priorities: [{ goal: 'learning', scope: 'experiment' }], because: 'try' }] }),
    company().map(g => g.id === 'research' ? { ...g, owner: 'op:bo' } : g),
    changeContext(company(), 'research', { adjustments: [{ group, using: grant, priorities: [{ goal: 'learning', scope: 'experiment' }], because: 'try' }] }),
    changeContext(company(), 'research', { adjustments: [{ group, using: grant, priorities: [{ goal: 'safety', scope: 'research' }], because: 'unrelated' }] }),
  ];
  for (const next of variants) { assert.throws(() => r.engine.reload(next), ContextResolutionError); assert.equal(r.engine.graph, original); }
});
it('redelegates only the granted group and preserves group positions [graph#context]', () => {
  const next = changeContext(company(), 'research', { grants: [{ id: 'experiment', group, to: { goal: 'experiment', owner: 'op:ana' }, because: 'local learning' }] });
  const adjusted = changeContext(next, 'experiment', { adjustments: [{ group, using: { goal: 'research', id: 'experiment' }, priorities: [{ goal: 'learning', scope: 'experiment' }], because: 'local experiment' }] });
  assert.equal(resolveContext(new GoalGraph(adjusted), 'experiment')!.groups[0]!.priorities[0]!.scope, 'experiment');
  const denied = adjusted.map(g => g.id === 'company' ? { ...g, context: { ...g.context, grants: g.context!.grants!.map(x => ({ ...x, redelegate: false })) } } : g);
  assert.throws(() => new GoalGraph(denied), /redelegation/);
});
it('protects inherited holds from overrides and weakening [submit#protected-context]', async () => {
  const goals = changeContext(company(), 'company', { obligations: ['safety'] });
  const r = rig(goals);
  assert.deepEqual(r.engine.resolve('experiment').obligations[0]!.protectedBy, ['company']);
  const request = { goal: 'experiment', requestId: 'unsafe', base: r.base, change: { files: { 'x': 'unsafe' } }, actor: r.who.ana, why: 'profit', override: { holds: ['safety'], reason: 'profit' } };
  const records = await r.engine.records('experiment');
  const claims = await r.store.claimed('experiment');
  const preview = await r.engine.check(request);
  assert.notEqual(preview.verdict, 'pass');
  assert.equal(preview.overrideEligibility!.eligible, false);
  assert.match(preview.overrideEligibility!.reasons[0]!, /protected/);
  assert.equal(await r.store.head('checkout'), r.base);
  assert.deepEqual(await r.engine.records('experiment'), records);
  assert.deepEqual(await r.store.claimed('experiment'), claims);
  const out = await r.engine.submit(request); assert.equal(out.kind, 'reject');
  if (out.kind !== 'reject') assert.fail();
  assert.match(out.reasons[0]!, /protected/); assert.equal(await r.store.head('checkout'), r.base);
  const weaker = goals.map(g => g.id === 'experiment' ? { ...g, hold: { min: 0 }, measure: goals.find(x => x.id === 'safety')!.measure! } : g);
  assert.throws(() => r.engine.reload(weaker), /cannot loosen/);
});
it('separates priority hashes from obligation locks and preserves replay [records#context]', async () => {
  const r = rig(company()); const lock = r.engine.resolve('experiment').lock;
  const original = r.engine.context('experiment')!;
  const request = { goal: 'experiment', requestId: 'work', base: r.base, change: { files: {} }, actor: r.who.ana, why: 'learn' };
  const before = await r.engine.submit(request);
  const next = company().map(g => g.id === 'learning' ? { ...g, statement: 'A changed learning objective' } : g);
  assert.ok(r.engine.contextChanges(next).some(c => c.goal === 'experiment'));
  r.engine.reload(next);
  assert.notEqual(r.engine.context('experiment')!.hash, original.hash);
  assert.equal(r.engine.resolve('experiment').lock, lock);
  assert.deepEqual(await r.engine.submit(request), { ...before, replayed: true });
  assert.throws(() => { original.groups.length = 0; }, TypeError);
  assert.equal(r.engine.lockfile().goals.experiment!.contextHash, r.engine.context('experiment')!.hash);
});
it('validates cycles, duplicates, scope and long chains without recursive context resolution [graph#context]', () => {
  assert.throws(() => new GoalGraph(changeContext(company(), 'company', { parent: 'experiment' })), /cycle/);
  assert.throws(() => new GoalGraph(changeContext(company(), 'company', { groups: [{ id: 'x', priorities: [{ goal: 'profit', scope: 'research' }] }] })), /scope/);
  const nodes = Array.from({ length: 2000 }, (_, i) => define({ id: `g${i}`, statement: 'node', context: i === 1999 ? {} : { parent: `g${i+1}` } }));
  assert.ok(resolveContext(new GoalGraph(nodes), 'g0'));
  assert.throws(() => define({ id: 'bad', statement: 'bad', context: { groups: [] , typo: true } as GoalContext }), /shape/);
});

it('retains context across queued operations and checks every target [records#context]', async () => {
  const r = rig(company()); const original = r.engine.context('experiment')!;
  const candidate = r.store.candidate.bind(r.store);
  r.store.candidate = async (...args) => {
    r.engine.reload(company().map(g => g.id === 'learning' ? { ...g, statement: 'new intent' } : g));
    return candidate(...args);
  };
  const out = await r.engine.submit({ goal: 'experiment', requestId: 'snapshot', base: r.base, change: { files: {} }, actor: r.who.ana, why: 'learn' });
  assert.equal(out.records[0]!.context!.hash, original.hash);
  assert.notEqual(r.engine.context('experiment')!.hash, original.hash);
  const multi = [...company(), define({ id: 'other', statement: 'other', workspace: 'checkout', context: { parent: 'research', obligations: ['safety'] } })];
  r.engine.reload(multi);
  const rejected = await r.engine.submit({ goal: ['experiment', 'other'], requestId: 'multi', base: r.base, change: { files: { 'x': 'x' } }, actor: r.who.ana, why: 'learn' });
  assert.equal(rejected.kind, 'reject');
  assert.deepEqual(rejected.records.map(x => x.context!.goal), ['experiment', 'other']);
  assert.equal(await r.store.head('checkout'), r.base);
});

it('persists delegated intent and protected rejection in Git across restart [records#context] [submit#protected-context]', async () => {
  const { mkdtemp, rm, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { GitStore, Engine } = await import('./index.ts');
  const { actors } = await import('./testing/fixture.ts');
  const dir = await mkdtemp(join(tmpdir(), 'context-git-'));
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_COMMITTER_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_EMAIL: 'test@example.com' } }).trim();
  try {
    git('init', '-q', '-b', 'checkout'); git('commit', '-q', '--allow-empty', '-m', 'base');
    const base = git('rev-parse', 'HEAD'); git('checkout', '-q', '-b', 'experiment');
    await writeFile(join(dir, 'learning.txt'), 'Paid for useful evidence'); git('add', '.'); git('commit', '-q', '-m', 'learn');
    const change = git('rev-parse', 'HEAD'); const who = actors(); const store = new GitStore(dir);
    const open = (goals: Goal[]) => new Engine({ goals, store, signer: who.engine, trust: who.keys });
    const engine = open(company());
    const request = { goal: 'experiment', requestId: 'git-learn', base, change, actor: who.ana, why: 'Invest in learning' };
    const landed = await engine.submit(request); assert.equal(landed.kind, 'land');
    engine.reload(changeContext(company(), 'company', { obligations: ['safety'] }));
    const rejected = await engine.submit({ ...request, requestId: 'unsafe', override: { holds: ['safety'], reason: 'profit' } });
    assert.equal(rejected.kind, 'reject');
    const reopened = open(company());
    assert.deepEqual(await reopened.submit(request), { ...landed, replayed: true });
    assert.deepEqual(await reopened.submit({ ...request, requestId: 'unsafe' }), { ...rejected, replayed: true });
    assert.deepEqual((await reopened.records('experiment')).map(r => r.kind), ['land', 'reject']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

it('combines protected floors, refuses conflicts and distinguishes policy changes from priority changes [submit#protected-context]', () => {
  const stronger = define({ id: 'stronger', statement: 'Stronger safety', hold: { min: 2 }, measure: { from: 'artifact:safety', version: 1, unit: 'score', value: (n: number) => n } });
  const incompatible = define({ id: 'ceiling', statement: 'Ceiling', hold: { max: 0 }, measure: { from: 'artifact:safety', version: 1, unit: 'score', value: (n: number) => n } });
  const initial = changeContext(company(), 'company', { obligations: ['safety'] });
  const r = rig(initial); const before = r.engine.resolve('experiment').lock;
  const next = changeContext([...initial, stronger], 'research', { obligations: ['stronger'] });
  r.engine.reload(next);
  assert.equal((r.engine.resolve('experiment').obligations[0]!.bound as { min: number }).min, 2);
  assert.deepEqual(r.engine.resolve('experiment').obligations[0]!.protectedBy, ['company', 'research']);
  assert.notEqual(r.engine.resolve('experiment').lock, before);
  assert.throws(() => new GoalGraph(changeContext([...initial, incompatible], 'research', { obligations: ['ceiling'] })), /incompatible protected/);
});

it('rejects duplicate groups and priorities and retains context on claims [graph#context] [records#context]', async () => {
  const duplicate = { id: 'same', priorities: [{ goal: 'profit', scope: 'company' }] };
  assert.throws(() => new GoalGraph(changeContext(company(), 'company', { groups: [duplicate, duplicate] })), /duplicate/);
  assert.throws(() => new GoalGraph(changeContext(company(), 'research', { adjustments: [{ group, using: grant, priorities: [{ goal: 'learning', scope: 'research' }, { goal: 'learning', scope: 'research' }], because: 'duplicate' }] })), /duplicate/);
  const r = rig(company());
  const out = await r.engine.claim({ goal: 'experiment', scope: 'learn', actor: r.who.ana, estimate: 'one day', expects: 'evidence', why: 'learn' });
  assert.ok(out.held); assert.equal(out.record.context!.hash, r.engine.context('experiment')!.hash);
  assert.equal(out.record.context!.delegations[0]!.because, 'Invest in learning');
});

it('keeps the authority of a stronger protected bound when a weaker floor is added [submit#protected-context]', () => {
  const stronger = define({ id: 'stronger', statement: 'Stronger safety', hold: { min: 2 }, measure: { from: 'artifact:safety', version: 1, unit: 'score', value: (n: number) => n } });
  const goals = changeContext(changeContext([...company(), stronger], 'company', { obligations: ['stronger'] }), 'research', { obligations: ['safety'] });
  const obligation = rig(goals).engine.resolve('experiment').obligations[0]!;
  assert.equal(obligation.boundBy, 'stronger');
  assert.equal(obligation.imposedBy, 'stronger');
  assert.deepEqual(obligation.bound, { min: 2, open: false });
  assert.deepEqual(obligation.protectedBy, ['company', 'research']);
});

it('rejects malformed nested audit context even with a recomputed context hash [records#context]', async () => {
  const { validContextSnapshot } = await import('./goal-context.ts');
  const { hashOf } = await import('./hash.ts');
  const context = rig(changeContext(company(), 'company', { obligations: ['safety'] })).engine.context('experiment')!;
  assert.equal(validContextSnapshot(context), true);
  const corruptions: Array<(c: any) => void> = [
    c => { c.parent = 42; },
    c => { c.obligations[0].imposedBy = 42; },
    c => { c.protectedObligations[0] = null; },
    c => { c.protectedObligations[0].bound.min = 'zero'; },
    c => { c.protectedObligations[0].protectedBy = [42]; },
    c => { c.delegations[0].from = null; },
    c => { c.groups[0].original[0].scope = 42; },
    c => { delete c.groups[0].adjustments[0].owner; },
  ];
  for (const corrupt of corruptions) {
    const clone = structuredClone(context); corrupt(clone);
    const { hash: _, ...body } = clone; clone.hash = hashOf(body);
    assert.equal(validContextSnapshot(clone), false);
  }
});

it('does not extend a non-redelegable grant through a sibling or a new local group [graph#context]', () => {
  const base = changeContext(company(), 'company', { grants: [{ id: 'research', group, to: { goal: 'research', owner: 'op:ana' }, because: 'local only' }] });
  const redelegated = changeContext(base, 'research', {
    groups: [{ id: 'commercial', priorities: [{ goal: 'profit', scope: 'research' }] }],
    grants: [{ id: 'experiment', group, to: { goal: 'experiment', owner: 'op:ana' }, because: 'try to extend' }],
  });
  assert.throws(() => new GoalGraph(redelegated), /redelegation/);
  const sibling = [...base, define({ id: 'sibling', statement: 'sibling', context: { parent: 'company', adjustments: [{ group, using: grant, priorities: [{ goal: 'profit', scope: 'sibling' }], because: 'borrow grant' }] } })];
  assert.throws(() => new GoalGraph(sibling), /matching delegation/);
});

it('signs complete judged priority intent and choice/approval policy snapshots [records#context]', async () => {
  const { agent } = await import('./goal.ts');
  const { validContextSnapshot } = await import('./goal-context.ts');
  const goals = company().map(g => g.id === 'learning' ? define({
    id: 'learning', statement: 'Learning judged independently', serves: ['profit'],
    judge: agent({ id: 'reviewer', model: 'test-model', prompt: 'review.md' }),
    criteria: { prompt: 'criteria.md', scale: { 1: 'weak', 5: 'strong' } },
  }) : g);
  goals.push(define({ id: 'choice', statement: 'Allowed licenses', hold: { choice: ['MIT'] }, measure: { from: 'artifact:licenses', version: 1, check: () => true } }));
  goals.push(define({ id: 'approval', statement: 'Approval required', hold: true, measure: { from: 'artifact:approval', version: 1, by: ['op:ana'] } }));
  const r = rig(changeContext(goals, 'company', { obligations: ['choice', 'approval'] }));
  const context = r.engine.context('experiment')!;
  assert.equal(validContextSnapshot(context), true);
  const claim = await r.engine.claim({ goal: 'experiment', scope: 'learn', actor: r.who.ana, estimate: 'one day', expects: 'evidence', why: 'learn' });
  assert.ok(claim.held);
  assert.equal(verify(claim.record, r.who.keys.verify), true);
  assert.deepEqual(claim.record.context!.groups[0]!.priorities[0]!.judge, goals.find(g => g.id === 'learning')!.judge);
});

it('reports removal of protection as a policy loosening even with identical limits [submit#protected-context]', () => {
  const ordinary = company().map(g => g.id === 'experiment' ? { ...g, governedBy: ['safety'] } : g);
  const protectedGoals = changeContext(ordinary, 'company', { obligations: ['safety'] });
  const r = rig(protectedGoals);
  const changes = r.engine.loosenings(ordinary);
  assert.ok(changes.some(c => c.goal === 'experiment' && c.loosened.some(o => o.measure === 'artifact:safety@1 score')));
  assert.notEqual(r.engine.resolve('experiment').lock, rig(ordinary).engine.resolve('experiment').lock);
  assert.deepEqual(rig(ordinary).engine.loosenings(protectedGoals), []);
});

it('reports removed endpoints of protected ranges as loosenings [submit#protected-context] [graph#lockfile]', () => {
  const base = changeContext(company(), 'company', { obligations: ['safety'] })
    .map(g => g.id === 'safety' ? { ...g, hold: { min: 1, max: 10 } } : g);
  const r = rig(base);
  for (const hold of [{ min: 1 }, { max: 10 }, { min: 2 }, { max: 9 }]) {
    const next = base.map(g => g.id === 'safety' ? { ...g, hold } : g);
    const diff = r.engine.loosenings(next).find(x => x.goal === 'experiment');
    assert.equal(diff?.loosened.length, 1, JSON.stringify(hold));
    const reverse = rig(next).engine.loosenings(base);
    if (hold.min === 2 || hold.max === 9) assert.ok(reverse.some(x => x.goal === 'experiment'));
    else assert.deepEqual(reverse, []);
  }
  const tighter = base.map(g => g.id === 'safety' ? { ...g, hold: { min: 2, max: 9 } } : g);
  assert.deepEqual(r.engine.loosenings(tighter), []);
});

it('rejects stale delegation after recipient ownership changes without adopting the reload [graph#context]', () => {
  const r = rig(company());
  const before = r.engine.context('experiment');
  const changed = company().map(g => g.id === 'research' ? { ...g, owner: 'op:new-owner' } : g);
  assert.throws(() => r.engine.reload(changed), /named owner|matching delegation/);
  assert.equal(r.engine.context('experiment'), before);
});
