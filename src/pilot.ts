/** A single-policy pilot. Project and audit repositories have separate refs. */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import {
  Engine, GitStore, GoalGraph, Inputs, KeyRing, attest, canonical, ed25519Signer, evaluateAll, hashOf,
  goal, overall, queueScope, resolve as resolveGoal, verifyChain, type Goal, type GoalId, type Record, type Submission, type Verdict,
} from './index.ts';

const engineId = 'engine:pilot';
const actorId = 'op:pilot';
const runnerId = 'runner:pilot-ci';
const inputName = 'artifact:pilot.ci';
type PilotGoal = 'demo' | 'pilot.ci';

function git(dir: string, ...args: string[]) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function firstCommit(directory: string, retry: string) {
  try { return git(directory, 'rev-parse', '--verify', 'HEAD^{commit}'); }
  catch (error) {
    if (String((error as {stderr?: string}).stderr).includes('not a git repository')) {
      throw Error(`This directory is not a Git project. Run git init and create your first commit, then ${retry}.`);
    }
    const head = spawnSync('git', ['-C', directory, 'symbolic-ref', '-q', 'HEAD'], { encoding: 'utf8' });
    if (head.status === 0) {
      const ref = spawnSync('git', ['-C', directory, 'show-ref', '--verify', '--quiet', head.stdout.trim()]);
      if (ref.status === 1) throw Error(`Create your first commit, then ${retry}.`);
    }
    throw error;
  }
}

export function initPilot(directory: string) {
  const state = resolve(directory);
  mkdirSync(state, { mode: 0o700 }); // Exclusive: a retry cannot rotate an existing identity.
  try {
    git(state, 'init', '--bare', 'audit.git');
    const keys = [engineId, actorId, runnerId].map(id => [id, ed25519Signer(id)] as const);
    for (const field of ['privateKey', 'publicKey'] as const) {
      const pems = Object.fromEntries(keys.map(([id, key]) => [id, key[field]]));
      writeFileSync(join(state, field === 'privateKey' ? 'private.json' : 'public.json'),
        JSON.stringify(pems, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    }
  } catch (error) {
    rmSync(state, { recursive: true, force: true });
    throw error;
  }
  return { state, audit: join(state, 'audit.git'), trust: join(state, 'public.json') };
}

/** Publish all identities and the audit repo together when several initializers race. */
export function ensurePilot(directory: string) {
  if (existsSync(directory)) return;
  mkdirSync(dirname(directory), {recursive:true});
  const staging = mkdtempSync(join(dirname(directory), '.mnmx-init-'));
  try {
    const ready = join(staging,'ready');
    initPilot(ready);
    try { renameSync(ready,directory); }
    catch (error) {
      if (!['EEXIST','ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code ?? '') || !existsSync(join(directory,'public.json'))) throw error;
    }
  } finally { rmSync(staging,{recursive:true,force:true}); }
}

function publicTrust(path: string) {
  const keys = JSON.parse(readFileSync(path, 'utf8'));
  const trust = new KeyRing();
  for (const id of [engineId, actorId, runnerId]) trust.add(id, keys[id]);
  return trust;
}

function policy(id: PilotGoal, sha: string) {
  const owned = goal.with({ owner: actorId, nextReview: { on: 'next CI run' } });
  return [
    owned({ id: 'base.ci', statement: 'The recorded CI result passes.', hold: { min: 1 },
      measure: { from: inputName, version: 1, unit: 'pass', value: (result: { passed: boolean }) => Number(result.passed) } }),
    owned({ id: 'policy.tests', statement: 'The pilot requires a successful test workflow.', governedBy: ['base.ci'] }),
    owned({ id, statement: 'The committed candidate passes the pilot test policy.',
      governedBy: ['policy.tests'], workspace: 'pilot/' + sha }),
  ];
}

function identity(sha: string, run: string) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error('Expected a full SHA-1 Git commit ID');
  if (!/^[A-Za-z0-9_.-]{1,128}$/.test(run)) throw Error('Expected a run ID of 1–128 letters, digits, dots, underscores or hyphens');
  return sha + '/' + run;
}

function identities(state: string) {
  const directory = join(state, 'audit.git');
  const store = new GitStore(directory);
  const trust = publicTrust(join(state, 'public.json'));
  const keys = JSON.parse(readFileSync(join(state, 'private.json'), 'utf8'));
  const signer = (id: string) => {
    if (typeof keys[id] !== 'string') throw Error('Missing pilot identity ' + id);
    const key = ed25519Signer(id, keys[id]).signer;
    if (!trust.verify(id, id, key.sign(id))) throw Error('Pilot key does not match trusted identity ' + id);
    return key;
  };
  const actor = signer(actorId), runner = signer(runnerId);
  return {directory, store, trust, signer, actor, runner};
}

export function queueWriter(project: string, sha: string, goals: Goal[], state: string) {
  const {directory, store, trust, signer, actor, runner} = identities(state);
  const id = 'project.queue';
  const name = 'artifact:loop.review';
  const queue = goal({id, statement:'The assigned review turn finished on its recorded candidate.', owner:actorId,
    workspace:'loop/' + sha, nextReview:{on:'next assignment'}, hold:{min:1},
    measure:{from:name, version:1, unit:'review', value:(e: {verified:boolean}) => Number(e.verified)}});
  const engine = new Engine({store, trust, signer:signer(engineId), goals:[...goals, queue]});
  return {engine, actor, async finish(scope: string, token: string, evidence: {report:string; status:string; revision:string}) {
    if (evidence.revision !== sha || !['implemented','no-action','proposed'].includes(evidence.status)) throw Error('Missing completed loop evidence');
    const receipt = JSON.parse(readFileSync(evidence.report,'utf8'));
    if (receipt.candidate !== sha || receipt.status !== evidence.status || queueScope(receipt.item?.id) !== scope) throw Error('Candidate receipt does not match the claim and verified revision');
    importCommit(directory, project, sha);
    return engine.submit({requestId:'loop-'+token, goal:id, actor, scope, claimToken:token, base:sha, change:sha,
      why:'Completed isolated review turn: '+evidence.report,
      inputs:[attest(runner,{name,subject:sha,content:{...evidence,reportHash:hashOf(receipt),verified:true}})]});
  }};
}

// Only the pilot owns the COMMIT/RUN convention. A rejected request
// names a commit even though it did not advance the workspace head.
function checkoutRuns(rows: readonly Record[], commit: string) {
  return rows.filter(r => r.requestId.startsWith(commit + '/')).map(r => ({
    run: r.requestId.slice(commit.length + 1), decision: r.kind,
  }));
}

function writer(state: string, id: PilotGoal, sha: string) {
  const {directory, store, trust, signer, actor, runner} = identities(state);
  class StarterEngine extends Engine {
    override async read(goal: GoalId) {
      const view = await super.read(goal);
      const rows = await this.records(goal);
      // Ignore any append between the view and the verified history read.
      const end = view.latest ? rows.findIndex(r => r.signature === view.latest!.signature) : -1;
      if (view.latest && end < 0) throw Error('Pilot history changed during read');
      return { ...view, checkout: { commit: sha, runs: checkoutRuns(rows.slice(0, end + 1), sha) } };
    }
  }
  const PilotEngine = id === 'demo' ? StarterEngine : Engine;
  const engine = new PilotEngine({ store, trust, signer: signer(engineId), goals: policy(id, sha) });
  function submission(run: string, result: Verdict): Submission<string> {
    return {
      requestId: identity(sha, run), goal: id, base: sha, change: sha, actor,
      why: 'Pilot CI result for ' + sha + ' (run ' + run + ')',
      inputs: result === 'unknown' ? [] : [attest(runner, {
        name: inputName, subject: sha, content: { passed: result === 'pass', run },
      })],
    };
  }
  return { engine, directory, actor, submission };
}

function importCommit(directory: string, source: string, sha: string) {
  git(directory, 'fetch', '--no-tags', '--no-write-fetch-head', '--', source, sha + ':refs/pilot/candidates/' + sha);
  if (git(directory, 'cat-file', '-t', sha) !== 'commit') throw Error('Pilot subject must be a commit');
}

export function localPilotState(directory: string) {
  return join(git(directory, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'mnmx-pilot');
}

// Local rehearsal trusts the project's code. The CI recorder never invokes this runner.
function testCommit(source: string, sha: string): Verdict {
  const work = mkdtempSync(join(tmpdir(), 'mnmx-candidate-'));
  try {
    git(work, 'init', '--quiet');
    git(work, 'fetch', '--no-tags', '--', source, sha);
    git(work, '-c', 'advice.detachedHead=false', 'checkout', '--detach', sha);
    const manifest = join(work, 'package.json');
    if (!existsSync(manifest)) return 'unknown';
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
    if (!pkg.scripts?.test) return 'unknown';
    const npm = (args: string[]) => {
      const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
        cwd: work, stdio: ['ignore', 2, 2], timeout: 300000,
      });
      if (result.error || result.signal) return null;
      return result.status;
    };
    if (existsSync(join(work, 'package-lock.json')) || existsSync(join(work, 'npm-shrinkwrap.json'))) {
      if (npm(['ci', '--no-audit', '--no-fund']) !== 0) return 'unknown';
    } else {
      if (Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies }).length) return 'unknown';
    }
    const status = npm(['test']);
    return status === null ? 'unknown' : status === 0 ? 'pass' : 'fail';
  } finally { rmSync(work, { recursive: true, force: true }); }
}

export function localPilot(directory: string) {
  const state = localPilotState(directory);
  const sha = firstCommit(directory, 'retry your starter command');
  const pilot = writer(state, 'demo', sha);
  return { engine: pilot.engine, actor: pilot.actor, submission(id: string) {
    if (id !== 'demo') throw Error('The starter supplies goal demo');
    importCommit(pilot.directory, git(directory, 'rev-parse', '--absolute-git-dir'), sha);
    const result = testCommit(pilot.directory, sha);
    return pilot.submission('local-' + result, result);
  } };
}

async function verifiedHistory(directory: string, publicFile: string, id: PilotGoal) {
  const trust = publicTrust(publicFile);
  const store = new GitStore(directory);
  const rows = await store.records(id);
  const chain = verifyChain(rows, trust.verify);
  if (!chain.ok) throw Error('Invalid pilot record chain: ' + chain.reason);
  if (rows.some(row => row.goal !== id || row.actor !== actorId || row.engine !== engineId)) throw Error('Unexpected pilot record identity');
  return { store, rows, trust };
}

async function replay(directory: string, publicFile: string, id: PilotGoal, sha: string, run: string) {
  const requestId = identity(sha, run);
  const { store, rows, trust } = await verifiedHistory(directory, publicFile, id);
  const record = rows.find(row => row.requestId === requestId);
  if (!record) throw Error('No pilot decision for ' + requestId);
  const resolution = resolveGoal(new GoalGraph(policy(id, sha)), id);
  if (record.lock !== resolution.lock) throw Error('Install the pilot policy version that produced this decision');
  if (git(directory, 'rev-parse', '--verify', 'refs/pilot/candidates/' + sha + '^{commit}') !== sha) throw Error('Candidate ref mismatch');
  const evidence = await Promise.all(record.inputs.map(async ref => {
    const input = await store.input(ref);
    if (!input || input.attestedBy !== runnerId) throw Error('Missing or invalid pilot evidence ' + ref);
    return input;
  }));
  const inputs = new Inputs(evidence, { subject: sha, actor: record.actor, onBehalfOf: record.onBehalfOf, verify: trust.verify });
  const results = evaluateAll(resolution, inputs);
  const verdict = overall(results);
  if (inputs.rejected.length || canonical(results) !== canonical(record.results) ||
      (verdict === 'pass' ? record.kind !== 'land' || record.head !== sha : record.kind !== 'reject')) throw Error('Pilot replay disagrees with signed decision');
  return { goal: id, candidate: sha, run, verdict, decision: record.kind, results, recordedAt: record.at };
}

export async function pilotCommand(args: string[]) {
  const [command, ...rest] = args;
  if (command === 'init' && rest.length === 1) return initPilot(rest[0]!);
  if (command === 'record' && rest.length === 5) {
    const [state, source, sha, run, result] = rest as [string, string, string, string, string];
    identity(sha, run);
    if (result !== 'pass' && result !== 'fail' && result !== 'unknown') throw Error('Expected pass, fail or unknown');
    const pilot = writer(state, 'pilot.ci', sha);
    importCommit(pilot.directory, resolve(source), sha);
    const outcome = await pilot.engine.submit(pilot.submission(run, result));
    const verdict = overall(outcome.records[0]!.results);
    if (verdict !== result) throw Error('Run ID already has a different decision or candidate evidence was rejected');
    return { candidate: sha, run, verdict, decision: outcome.kind };
  }
  if (command === 'runs' && rest.length === 4) {
    const [audit, keys, id, commit] = rest as [string, string, string, string];
    if (id !== 'pilot.ci' && id !== 'demo') throw Error('Expected pilot.ci or demo');
    if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Expected a full SHA-1 Git commit ID');
    const { rows } = await verifiedHistory(audit, keys, id);
    if (!rows.length) throw Error('No signed pilot history to verify for ' + id);
    return { goal: id, commit, runs: checkoutRuns(rows, commit) };
  }
  if (command === 'replay' && rest.length === 5) {
    const [audit, keys, id, sha, run] = rest as [string, string, string, string, string];
    if (id !== 'pilot.ci' && id !== 'demo') throw Error('Expected pilot.ci or demo');
    return replay(audit, keys, id, sha, run);
  }
  throw Error('Usage: mnmx pilot init STATE | record STATE SOURCE COMMIT RUN pass|fail|unknown | runs AUDIT.git PUBLIC.json GOAL COMMIT | replay AUDIT.git PUBLIC.json GOAL COMMIT RUN');
}
