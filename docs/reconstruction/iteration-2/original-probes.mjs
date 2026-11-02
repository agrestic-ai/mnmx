import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { pathToFileURL } from 'node:url';
const target = resolvePath(process.argv[2] ?? process.env.AGRESTIC_PROBE_TARGET ?? new URL('./original',import.meta.url).pathname);
const { Engine, MemoryStore, goal, ed25519Signer, KeyRing, sign, recordHash, verifyChain } = await import(pathToFileURL(resolvePath(target,'src/index.ts')).href);

// Independent adversarial probes. No snapshot test fixtures are imported.
const now = () => new Date('2026-11-01T12:00:00.000Z');
function rig(StoreClass = MemoryStore) {
  const keys = new KeyRing();
  const make = id => {
    const { signer, publicKey } = ed25519Signer(id);
    keys.add(id, publicKey);
    return signer;
  };
  const owner = make('op:owner');
  const other = make('op:other');
  const engineSigner = make('engine:independent-probe');
  const store = new StoreClass();
  const base = store.seed('main', { 'app.txt': 'before' });
  const g = goal({ id: 'project', statement: 'Ship useful work', owner: owner.id,
    workspace: 'main', nextReview: { at: '2026-12-01T00:00:00.000Z' } });
  const engine = new Engine({ goals: [g], store, signer: engineSigner, trust: keys, now });
  return { owner, other, engineSigner, keys, store, base, engine };
}
const results = [];
{
  const r = rig();
  const body = { prev: null, kind: 'observe', goal: 'project', lock: 'probe-lock', actor: r.owner.id,
    onBehalfOf: r.owner.id, serves: ['project'], why: 'Independent concurrent append probe',
    inputs: [], results: [], at: now().toISOString() };
  const a = sign({ ...body, requestId: 'a' }, r.owner, r.engineSigner);
  const b = sign({ ...body, requestId: 'b' }, r.owner, r.engineSigner);
  const outcomes = await Promise.allSettled([r.store.append('project', a), r.store.append('project', b)]);
  const chain = await r.store.records('project');
  const verification = verifyChain(chain, r.keys.verify, r.engineSigner.id);
  assert.equal(outcomes.filter(x => x.status === 'fulfilled').length, 2);
  assert.equal(chain.length, 2);
  assert.equal(verification.ok, false);
  results.push({ probe: 'Concurrent MemoryStore append CAS', expectedContract: 'Exactly one append with prev=null succeeds',
    observed: { outcomes: outcomes.map(x => x.status), recordCount: chain.length,
      prevs: chain.map(x => x.prev), hashes: chain.map(recordHash), verification },
    conclusion: 'FAIL: both concurrent writers succeed and the resulting chain fails link verification' });
}
{
  const r = rig();
  const claim = await r.engine.claim({ goal: 'project', scope: 'feature', actor: r.owner,
    estimate: 'one hour', expects: 'useful change', why: 'Original owner reserves work' });
  assert.equal(claim.held, true);
  const checkpoint = await r.engine.checkpoint({ goal: 'project', scope: 'feature', actor: r.other,
    head: r.base, why: 'Unrelated actor tries to checkpoint the reserved work' });
  assert.equal(checkpoint.actor, r.other.id);
  assert.equal((await r.store.claimed('project'))[0].body.actor, r.owner.id);
  results.push({ probe: 'Unauthorized checkpoint', expectedContract: 'Only holder checkpoints its live claim',
    observed: { holder: r.owner.id, checkpointActor: checkpoint.actor, kind: checkpoint.kind },
    conclusion: 'FAIL: a different trusted person can checkpoint an active claim' });
}
{
  const r = rig();
  const review = { at: '2026-11-01T11:00:00.000Z' };
  const outcome = await r.engine.submit({ goal: 'project', requestId: 'next-review', actor: r.owner,
    base: r.base, change: { files: { 'app.txt': 'after' } }, nextReview: review, why: 'Make outcome due now' });
  assert.equal(outcome.kind, 'land');
  const view = await r.engine.read('project');
  const due = r.engine.due();
  assert.deepEqual(outcome.records[0].review, review);
  assert.notDeepEqual(view.nextReview, review);
  assert.equal(view.due, false);
  results.push({ probe: 'nextReview after land', expectedContract: 'Land sets next review used by read/due',
    observed: { recordReview: outcome.records[0].review, readNextReview: view.nextReview,
      readDue: view.due, dueGoals: due.due.map(g => g.id) },
    conclusion: 'FAIL: review is stored in record but read/due retain old goal review' });
}
{
  class FailingAppendStore extends MemoryStore {
    async append() { throw new Error('Injected durable-record write failure'); }
  }
  const r = rig(FailingAppendStore);
  let error;
  try {
    await r.engine.submit({ goal: 'project', requestId: 'atomicity', actor: r.owner,
      base: r.base, change: { files: { 'app.txt': 'after' } }, why: 'Probe land and record atomicity' });
  } catch (e) { error = e.message; }
  const head = await r.store.head('main');
  const chain = await r.store.records('project');
  assert.match(error, /Injected durable-record write failure/);
  assert.notEqual(head, r.base);
  assert.equal(chain.length, 0);
  assert.equal(r.store.files('main', head)['app.txt'], 'after');
  results.push({ probe: 'Land and record failure atomicity', expectedContract: 'Failed record write does not leave a landed unrecorded change',
    observed: { error, oldHead: r.base, newHead: head, files: r.store.files('main', head), recordCount: chain.length },
    conclusion: 'FAIL: submit throws after workspace changes, leaving zero audit records' });
}
const report = { runtime: process.version, snapshot: target, method: 'Independent API probes; assertions confirm observed defects, not goal compliance', results };
await writeFile(new URL('./original-probe-results.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
