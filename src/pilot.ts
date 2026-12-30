/** A single-policy pilot. Project and audit repositories have separate refs. */
import { execFileSync, spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createPrivateKey } from 'node:crypto';
import { tmpdir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { mnmxCommand } from './cli-help.ts';
import { repositoryEnv } from './store/gitenv.ts';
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

// Every Git command on audit.git names that exact repository, whatever repository-choosing variables were inherited.
const auditSpawn = (audit: string, args: string[]) =>
  spawnSync('git', args, { cwd: audit, env: { ...repositoryEnv(audit), LC_ALL: 'C' }, encoding: 'utf8', maxBuffer: 1 << 30 });
const auditGit = (audit: string, ...args: string[]) => {
  const run = auditSpawn(audit, args);
  if (run.status !== 0) throw Object.assign(Error(`git ${args[0]} failed: ${run.error?.message ?? run.stderr.trim()}`), {stderr: run.stderr});
  return run.stdout.trim();
};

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
    auditGit(state, 'init', '--bare', 'audit.git');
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

const pilotIds = [engineId, actorId, runnerId];
const codeOf = (error: unknown) => (error as NodeJS.ErrnoException).code;

/** A private key that ed25519Signer can use as it is. An empty or foreign key would make it create a new one. */
function usablePrivateKey(id: string, key: string) {
  if (!key.trim() || createPrivateKey(key).asymmetricKeyType !== 'ed25519') throw Error('not a usable key');
  return ed25519Signer(id, key);
}

function readKeys(path: string, check: (id: string, key: string) => unknown) {
  const text = readFileSync(path, 'utf8');
  try {
    const keys = JSON.parse(text);
    for (const id of pilotIds) { if (typeof keys?.[id] !== 'string') throw Error(); check(id, keys[id]); }
    return keys as {[id: string]: string};
  } catch { throw Error('not valid'); }
}

/** 'refs': history is there. 'objects': objects but no refs (a stopped first write, a shallow clone, a first fetch). 'empty': nothing. */
function openAudit(audit: string) {
  if (!readdirSync(audit).length) return undefined; // An empty folder holds nothing.
  const repo = repositoryEnv(audit).GIT_DIR!;
  // A file Git needs that the system refuses is reported with its error and path, not as "not a repository".
  if (statSync(repo).isDirectory()) for (const [name, read] of [['HEAD', (p: string) => readFileSync(p)], ['refs', (p: string) => readdirSync(p, {recursive: true})], ['objects', (p: string) => readdirSync(p)]] as const)
    try { read(join(repo, name)); } catch (error) { if (codeOf(error) && codeOf(error) !== 'ENOENT') throw error; }
  // Every ref is checked. Only a Git failure or a broken ref is damage; other error-stream text (such as GIT_TRACE) is not.
  const run = (args: string[]) => {
    const found = auditSpawn(audit, args), line = found.stderr.split('\n').find(l => /ignoring broken ref|^fatal: /.test(l));
    if (found.status !== 0 || found.stderr.includes('ignoring broken ref')) throw Object.assign(Error('not a repository'), {gitError: line?.replace(/^(warning|fatal): /, '').replace(/ \(or any.*$|: '.*'$/, '')});
    return found.stdout;
  };
  if (run(['for-each-ref']).trim()) return 'refs';
  return [...run(['count-objects', '-v']).matchAll(/^(?:count|in-pack): (\d+)$/gm)].some(m => Number(m[1])) ? 'objects' : 'empty';
}

/** One problem in a damaged state folder: which file or repository, what is wrong, and the system or Git error where there is one. */
export type StateProblem = {name: 'audit.git' | 'private.json' | 'public.json', what: 'missing' | 'unreadable' | 'invalid', error?: string, detail?: string};
export type StateAnswer = {kind: 'absent' | 'complete' | 'completable'} | {kind: 'damaged', problems: StateProblem[], message: string};

const describe = (p: StateProblem) => p.detail ? `${p.name} ${p.detail}`
  : p.what === 'missing' ? `${p.name} is missing` : p.what === 'unreadable' ? `${p.name} cannot be read (${p.error})`
  : `${p.name} is not valid` + (p.error ? ` (${p.error})` : '');

const damagedTail = ' Saved decisions may still be there. Restore those files from a backup or fix their permissions before trying the same command again.';

/** The folder itself, or the folder a link points to. A link to nothing is damaged. */
function followLink(state: string): string | StateAnswer {
  if (!lstatSync(state, {throwIfNoEntry: false})?.isSymbolicLink()) return state;
  try { return realpathSync(state); }
  catch (error) {
    if (codeOf(error) !== 'ENOENT') throw error;
    return {kind: 'damaged', problems: [], message: `The saved history in ${state} cannot be used: it is a link to something that does not exist.` + damagedTail};
  }
}

/**
 * Classify a state folder once; every caller acts on this answer. absent: none of the three files exists. complete: both key files
 * hold the three identities and match, and audit.git is a Git repository. completable: only public.json is missing and no history
 * is at risk. damaged: anything else, each problem named with its system error. A denied read is never absent.
 */
export function classifyState(state: string, between?: (name: string) => void): StateAnswer {
  const linked = followLink(state);
  if (typeof linked !== 'string') return linked;
  state = linked;
  const problems: StateProblem[] = [], missing: StateProblem[] = [];
  const look = <T>(name: StateProblem['name'], open: (path: string) => T) => {
    try { const found = open(join(state, name)); if (found === undefined) missing.push({name, what: 'missing'}); return found; }
    catch (error) {
      const code = codeOf(error);
      if (code === 'ENOENT' && !lstatSync(join(state, name), {throwIfNoEntry: false})) missing.push({name, what: 'missing', error: code});
      else if (code === 'ENOENT') problems.push({name, what: 'invalid', error: code, detail: 'is a link to something that does not exist'});
      else if (code) problems.push({name, what: 'unreadable', error: name === 'audit.git' ? (error as Error).message : code});
      else problems.push({name, what: 'invalid', ...((error as {gitError?: string}).gitError && {error: (error as {gitError: string}).gitError})});
    }
  };
  const audit = look('audit.git', openAudit); between?.('audit.git');
  const priv = look('private.json', path => readKeys(path, usablePrivateKey)); between?.('private.json');
  const pub = look('public.json', path => readKeys(path, (id, key) => new KeyRing().add(id, key)));
  if (audit === 'objects' && missing.some(p => p.name === 'private.json')) problems.push({name: 'audit.git', what: 'invalid', detail: 'has objects but no refs'}); // Else they are an empty history; a new key would sit beside them.
  if (!problems.length && missing.some(p => p.name === 'public.json') && audit !== 'refs') return {kind: missing.length === 3 ? 'absent' : 'completable'};
  problems.push(...missing);
  const trust = new KeyRing();
  if (priv && pub && !pilotIds.every(id => { trust.add(id, pub[id]!); return trust.verify(id, id, ed25519Signer(id, priv[id]).signer.sign(id)); })) {
    problems.push({name: 'public.json', what: 'invalid', detail: 'does not match private.json'});
  }
  if (!problems.length) return {kind: 'complete'};
  return {kind: 'damaged', problems, message: `The saved history in ${state} cannot be used: ${problems.map(describe).join('; ')}. Saved decisions may still be there. ` +
    'Restore those files from a backup or fix their permissions before trying the same command again.'};
}

/** Stop before anything is written when the folder is damaged. */
export function refuseDamaged(state: string, between?: (name: string) => void) {
  let found = classifyState(state, between);
  // The files are read one after another, so a first init running at the same time can look damaged. Look again before refusing.
  for (let again = 0; found.kind === 'damaged' && again < 4; again++) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    found = classifyState(state);
  }
  if (found.kind === 'damaged') throw Error(found.message);
  return found;
}

/** An error with code ENOENT, so an adapter that falls back on a missing file still works. */
const notSaved = (message: string) => Object.assign(Error(message, {cause: Object.assign(Error('public.json does not exist'), {code: 'ENOENT'})}), {code: 'ENOENT'});

/** Reads need a complete folder. An absent or unfinished one is refused with init advice for the project directory. */
export function requireState(state: string, project: string) {
  if (refuseDamaged(state).kind === 'complete') return;
  throw notSaved('This checkout has no saved history here. Running ' + mnmxCommand + ' init --goals starts new history and does not bring back earlier decisions; ' +
    'run it in the project directory ' + resolve(project));
}

// Lose a race quietly: another init already put that piece in place.
const ignoreTaken = (action: () => unknown) => { try { return action(); } catch (error) { if (!['EEXIST', 'ENOTEMPTY'].includes(codeOf(error) ?? '')) throw error; } };

/**
 * Make sure the identity exists: 'created' when this call completed it, 'found' when it was complete. A damaged folder is refused.
 * A completable one is filled piece by piece, public.json last, so concurrent initializers converge and existing keys are kept.
 * Follow-ups: .mnmx-init folders left by a stopped init are not cleaned up, file systems without hard links cannot complete a folder,
 * and listing many loose refs has no measured cost yet.
 */
export function ensurePilot(directory: string, between?: (name: string) => void): 'created' | 'found' {
  if (refuseDamaged(directory, between).kind === 'complete') return 'found';
  const target = followLink(directory); // A live link is worked on through its target.
  if (typeof target === 'string') directory = target;
  mkdirSync(dirname(directory), {recursive:true});
  const staging = mkdtempSync(join(dirname(directory), '.mnmx-init-'));
  try {
    const ready = join(staging,'ready');
    initPilot(ready);
    if (ignoreTaken(() => { renameSync(ready,directory); return true; })) return 'created';
    ignoreTaken(() => renameSync(join(ready, 'audit.git'), join(directory, 'audit.git')));
    const privateFile = join(directory, 'private.json');
    ignoreTaken(() => linkSync(join(ready, 'private.json'), privateFile));
    const keys = readKeys(privateFile, usablePrivateKey);
    const next = join(ready, 'public.next');
    writeFileSync(next, JSON.stringify(Object.fromEntries(pilotIds.map(id => [id, ed25519Signer(id, keys[id]).publicKey])), null, 2) + '\n', {flag:'wx', mode:0o600});
    try { linkSync(next, join(directory, 'public.json')); return 'created'; }
    catch (error) {
      if (codeOf(error) === 'EEXIST') return 'found';
      throw error;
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
  // A writer runs only over a complete folder, so a claim or decision can never land anywhere else.
  if (refuseDamaged(state).kind !== 'complete') throw notSaved(`There is no complete saved history in ${state}, so nothing was written. ` +
    `Record into a folder made by ${mnmxCommand} pilot init.`);
  const directory = join(state, 'audit.git');
  const store = new GitStore(directory, { exactRepository: true });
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
  return {engine, actor,
    // Lets a loop learn at the start of a turn what finish would refuse at the end: a shallow checkout whose parents are not saved.
    refuseShallow() {
      if (git(project, 'rev-parse', '--is-shallow-repository') === 'true') importCommit(directory, project, sha);
    },
    async finish(scope: string, token: string, evidence: {report:string; status:string; revision:string}) {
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
  let reason: string | undefined; // Why the last submission's result is unknown, in words for a person.
  class StarterEngine extends Engine {
    override async check(submission: Submission<string>) {
      return { ...(reason && { reason }), ...await super.check(submission) };
    }
    override async submit(submission: Submission<string>) {
      return { ...(reason && { reason }), ...await super.submit(submission) };
    }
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
  function submission(run: string, result: Verdict, unknown?: string): Submission<string> {
    reason = unknown;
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
  const ref = 'refs/pilot/candidates/' + sha;
  const fetch = (...extra: string[]) => {
    const run = auditSpawn(directory, ['fetch', '--no-tags', '--no-write-fetch-head', ...extra, '--', source, sha + ':' + ref]);
    if (run.status !== 0) throw Object.assign(Error(`git fetch failed: ${run.error?.message ?? run.stderr.trim()}`), {stderr: run.stderr});
    return run.stderr.trim();
  };
  const present = () => auditSpawn(directory, ['rev-parse', '--verify', '--quiet', ref]).stdout.trim() === sha;
  // A history holding a commit without its parents makes the source leave those parents out, so the plain fetch can fail.
  let reason: string;
  try { reason = fetch(); } catch (first) {
    try { reason = fetch('--refetch'); } catch (second) {
      // Keep Git's first error first; show the second only when it says something else.
      const one = (first as Error).message, two = (second as Error).message;
      if (one !== two) (first as Error).message = `${one}; a second fetch also failed: ${two.replace(/^git fetch failed: /, '')}`;
      throw first;
    }
  }
  // Git exits 0 but saves nothing when the source is a shallow clone.
  if (!present()) throw Error(/shallow/.test(reason)
    ? 'This copy of the project has only part of its history, so nothing was recorded. Run git fetch --unshallow there, or in GitHub Actions set fetch-depth: 0 on the checkout step, then try again.'
    : `Git did not bring in commit ${sha}, so nothing was recorded: ${reason}`);
  if (auditGit(directory, 'cat-file', '-t', sha) !== 'commit') throw Error('Pilot subject must be a commit');
  // An earlier version could keep a commit whose parents are missing; fetch again to repair it.
  const complete = () => auditSpawn(directory, ['rev-list', '--quiet', sha]).status === 0;
  if (!complete()) {
    fetch('--refetch');
    if (!present() || !complete()) throw Error(`The saved history is missing parents of commit ${sha}, so nothing was recorded. Record it from a copy of the project with its full history.`);
  }
}

export function localPilotState(directory: string) {
  return join(git(directory, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'mnmx-pilot');
}

function* packageBins(directory: string) {
  for (let dir = directory; ; dir = dirname(dir)) {
    yield join(dir, 'node_modules', '.bin');
    if (dir === dirname(dir)) return;
  }
}

// A file named node_modules, or a folder that holds only a cache such as .cache, cannot change a test.
function canHoldPackages(found: string) {
  try { if (!statSync(found).isDirectory()) return false; }
  catch { return false; }
  try { return readdirSync(found).some(name => name === '.bin' || !name.startsWith('.')); }
  catch { return true; } // Node may still load a package by name from a folder that cannot be listed.
}

function toolDirectory(path: string) {
  try { return realpathSync(path); }
  catch { return resolve(path); }
}

const isPackageBin = (dir: string) => /(^|[\\/])node_modules[\\/]\.bin[\\/]*$/.test(dir);

/**
 * Point `link` at what to run in place of a `node` command, and return the Node behind it, or nothing when it cannot be confirmed. The command
 * can be a script that adds packages, such as the ones that pnpm writes. `path` is the PATH that the commit's test will get.
 */
function linkNode(command: string, link: string, path: string, cwd: string, env: NodeJS.ProcessEnv) {
  const { NODE_OPTIONS: _, NODE_COMPILE_CACHE: __, NODE_PATH: ___, ...plain } = env; // They can load other code or write into the checkout.
  const ask = (file: string, given: NodeJS.ProcessEnv) => {
    // The shell also runs a script without a #! line. The marks find the answer among other output.
    const answer = spawnSync('/bin/sh', ['-c', 'exec "$0" -p "$1"', file, '`\\nmnmx-node=${process.execPath}=mnmx-node\\nmnmx-set=${JSON.stringify([process.execArgv.length,Object.entries(process.env).filter(([name])=>/^(NODE_|npm_config_|PATH$)/i.test(name))])}=mnmx-set\\n`'],
      { cwd, env: given, encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'ignore'] });
    const program = /mnmx-node=([^]*)=mnmx-node/.exec(answer.stdout ?? '')?.[1];
    if (!program || !isAbsolute(program) || !existsSync(program)) return undefined;
    const [options, set] = JSON.parse(/mnmx-set=(.*)=mnmx-set/.exec(answer.stdout)?.[1] ?? '[2,[]]') as [number, [string, string][]];
    // -p and its text are two options. Any more, a new folder on PATH or another setting for Node or npm can bring in packages from outside the commit.
    const adds = options > 2 || set.some(([name, value]) => name === 'PATH' ? value.split(delimiter).some(dir => !path.split(delimiter).includes(dir)) : value !== given[name]);
    return { program: toolDirectory(program), adds };
  };
  const program = ask(command, plain)?.program, real = toolDirectory(command);
  if (!program) return undefined;
  // A link to a place outside node_modules, such as a version manager, can choose its Node per folder, so try that first. Ask through the link,
  // because a script can look for its files beside its own name, and some programs are a Node only with a variable that the script sets.
  for (const file of real.split(sep).includes('node_modules') ? [program] : [real, program]) {
    rmSync(link, { force: true });
    symlinkSync(file, link);
    const answer = ask(link, { ...plain, PATH: path });
    if (answer?.program === program && !answer.adds) return program;
  }
  rmSync(link);
  return undefined;
}

// Local rehearsal trusts the project's code. The CI recorder never invokes this runner.
function testCommit(source: string, sha: string, project: string): Verdict {
  const work = mkdtempSync(join(tmpdir(), 'mnmx-candidate-'));
  let nodes: string | undefined; // A second temporary folder, only for a Node from a tool folder. Inside the checkout, a test could find or remove it.
  // Without these settings, Git tidies the checkout in the background and can write there while it is being removed.
  const quiet = ['-c', 'maintenance.auto=false', '-c', 'gc.auto=0'];
  const env = repositoryEnv(), git = (dir: string, ...args: string[]) => execFileSync('git', ['-C', dir, ...quiet, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] }); // A hook's GIT_DIR must not reach init, fetch, checkout or the project's tests.
  try {
    git(work, 'init', '--quiet');
    git(work, 'fetch', '--no-tags', '--', source, sha);
    git(work, '-c', 'advice.detachedHead=false', 'checkout', '--detach', sha);
    const manifest = join(work, 'package.json');
    if (!existsSync(manifest)) return 'unknown';
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
    if (!pkg.scripts?.test) return 'unknown';
    // A shell started through npm or npx puts that project's node_modules/.bin on PATH, and NODE_PATH can name packages from there.
    // Drop every such folder, by its written or real path. The project's own node_modules can link to a folder with any name.
    const own = new Set([process.cwd(), project].flatMap(dir => [...packageBins(toolDirectory(dir))].map(toolDirectory)));
    const isToolFolder = (dir: string) => own.has(toolDirectory(dir)) || [dir, toolDirectory(dir)].some(isPackageBin);
    const path = (env.PATH ?? '').split(delimiter), dropped = path.filter(dir => dir && isToolFolder(dir));
    // npx -p node@24 puts that Node in another folder's node_modules/.bin. At the same place on PATH, put a folder that holds only that Node. The
    // shell then picks the same Node without the tools beside it. The project's own Node is left out, because the commit may not declare it.
    // On Windows, .bin holds node.cmd, which is not looked up here, so a tool folder's Node is not used there.
    const nodeFile = (dir: string) => {
      const file = resolve(dir, 'node');
      try { accessSync(file, constants.X_OK); return process.platform !== 'win32' && statSync(file).isFile() ? file : undefined; }
      catch { return undefined; }
    };
    // Below the project's own node_modules, only an npx cache can hold a chosen Node.
    const undeclared = (file: string) => [...own].some(bin => file.startsWith(dirname(bin) + sep) && !relative(dirname(bin), file).split(sep).includes('_npx'));
    const kept: string[] = [], hasNode = () => kept.some(dir => dir && nodeFile(dir));
    const newFolder = (name: string) => {
      nodes ??= realpathSync(mkdtempSync(join(tmpdir(), 'mnmx-node-')));
      if (nodes.includes(delimiter)) throw Error(`The temporary folder ${nodes} contains "${delimiter}", which separates folders on PATH. Set TMPDIR to another folder and try again.`);
      const folder = join(nodes, name);
      mkdirSync(folder);
      return folder;
    };
    const running = toolDirectory(process.execPath);
    const runningNode = (folder: string) => {
      if (undeclared(running)) return [];
      symlinkSync(running, join(folder, 'node'));
      return [folder];
    };
    let left = false; // Another project's Node was left out.
    const nodeFolder = (dir: string, index: number) => {
      const command = own.has(toolDirectory(dir)) ? undefined : nodeFile(dir);
      if (!command) return [];
      left = true;
      if ([dir, command].some(path => undeclared(toolDirectory(path)))) return [];
      const folder = newFolder(String(index)), after = path.slice(index + 1).filter(dir => !isToolFolder(dir));
      const program = linkNode(command, join(folder, 'node'), [...kept, folder, ...after].join(delimiter), work, env);
      if (program) return undeclared(program) ? [] : [folder];
      // A script that cannot be confirmed could add packages from outside the commit, so it never runs. Where it would be the first Node, use the one running mnmx.
      return hasNode() ? [] : runningNode(folder);
    };
    if (env.PATH) {
      for (const [index, dir] of path.entries()) kept.push(...(isToolFolder(dir) ? nodeFolder(dir, index) : [dir]));
      if (left && !hasNode()) kept.push(...runningNode(newFolder('last')));
      env.PATH = kept.join(delimiter);
    }
    const removed = [...new Set(dropped)].filter(dir => existsSync(dir));
    // A relative NODE_PATH entry inside the checkout is part of the commit.
    const nodePath = (env.NODE_PATH ?? '').split(delimiter).filter(Boolean);
    const inside = nodePath.filter(dir => !isAbsolute(dir) && normalize(dir).split(sep)[0] !== '..'), outside = nodePath.filter(dir => !inside.includes(dir));
    if (inside.length) env.NODE_PATH = inside.join(delimiter);
    else delete env.NODE_PATH;
    const leftOut = [removed.length && `PATH (${removed.join(', ')})`, outside.length && `NODE_PATH (${outside.join(', ')})`].filter(Boolean).join(' and ');
    const limit = 300000;
    const npm = (args: string[]) => {
      // npm adds ancestor bins after reading PATH, even for a fresh checkout.
      // Node also loads packages from any parent node_modules, with or without a .bin in it.
      for (let dir = dirname(realpathSync(work)); ; dir = dirname(dir)) {
        const found = join(dir, 'node_modules');
        if (canHoldPackages(found)) {
          const setting = process.platform === 'win32' ? 'TEMP' : 'TMPDIR', bin = join(found, '.bin');
          throw Error(`npm could use tools or packages from outside the temporary checkout (found ${existsSync(bin) ? bin : found}). ${dir === dirname(dir)
            ? 'It lies above every temporary folder. Move it, or run this where it does not exist.' : `Set ${setting} to a folder outside npm projects and try again.`}`);
        }
        if (dir === dirname(dir)) break;
      }
      const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
        cwd: work, env, stdio: ['ignore', 2, 2], timeout: limit,
      });
      // A command stopped by the time limit also has an error, but npm did start.
      if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') console.error(`npm ${args[0]} was stopped after ${limit / 1000} seconds.`);
      else if (result.error) console.error(`npm could not be started: ${result.error.message}.${removed.length ? ` The tool folders removed from PATH (${removed.join(', ')}) may have held npm.` : ''}`);
      if (result.error || result.signal) return null;
      if (result.status && leftOut) console.error(`npm ${args[0]} failed. These folders were removed from ${leftOut}. If the test needs a tool or package from one of them, add it to the project's devDependencies.`);
      return result.status;
    };
    if (existsSync(join(work, 'package-lock.json')) || existsSync(join(work, 'npm-shrinkwrap.json'))) {
      if (npm(['ci', '--no-audit', '--no-fund']) !== 0) return 'unknown';
    } else {
      if (Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies }).length) return 'unknown';
    }
    const status = npm(['test']);
    return status === null ? 'unknown' : status === 0 ? 'pass' : 'fail';
  } finally {
    try { if (nodes) rmSync(nodes, { recursive: true, force: true }); }
    finally { rmSync(work, { recursive: true, force: true }); }
  }
}

/** What the committed files lack for the starter check, and what to do about it. */
export function starterGap(directory: string, sha: string) {
  const files = git(directory, 'ls-tree', '--full-tree', '--name-only', sha).split('\n');
  let pkg;
  try { pkg = files.includes('package.json') ? JSON.parse(git(directory, 'show', sha + ':package.json')) : {}; }
  catch { return 'The starter check cannot read package.json in the last commit. Correct the file and commit it.'; }
  if (!pkg?.scripts?.test) {
    let local;
    try { local = JSON.parse(readFileSync(join(git(directory, 'rev-parse', '--show-toplevel'), 'package.json'), 'utf8')); }
    catch { /* No package.json to commit. */ }
    return 'The starter check runs npm test on the last commit, and ' + (local?.scripts?.test
      ? 'the test script in package.json is not in that commit. Commit package.json.'
      : 'this project has no npm test script there. Add one to package.json in the top folder of the repository, for example "scripts": {"test": "python3 -m unittest"}, and commit it.');
  }
  if (!files.includes('package-lock.json') && !files.includes('npm-shrinkwrap.json') &&
      Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies }).length) {
    return 'The starter check installs packages with npm ci, and the last commit has no package-lock.json. Run npm install and commit package-lock.json.';
  }
  return undefined;
}

export function localPilot(directory: string) {
  const sha = firstCommit(directory, 'retry your starter command');
  const state = localPilotState(directory);
  requireState(state, directory);
  const pilot = writer(state, 'demo', sha);
  return { engine: pilot.engine, actor: pilot.actor, submission(id: string) {
    if (id !== 'demo') throw Error('The starter supplies goal demo');
    importCommit(pilot.directory, git(directory, 'rev-parse', '--absolute-git-dir'), sha);
    const result = testCommit(pilot.directory, sha, directory);
    return pilot.submission('local-' + result, result, result === 'unknown' ? starterGap(directory, sha) ??
      'npm ci or npm test did not finish, so there is no result. Read the messages from npm that this command printed, correct the problem and try again.' : undefined);
  } };
}

async function verifiedHistory(directory: string, publicFile: string, id: PilotGoal) {
  const trust = publicTrust(publicFile);
  const store = new GitStore(directory, { exactRepository: true });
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
  if (auditGit(directory, 'rev-parse', '--verify', 'refs/pilot/candidates/' + sha + '^{commit}') !== sha) throw Error('Candidate ref mismatch');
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
