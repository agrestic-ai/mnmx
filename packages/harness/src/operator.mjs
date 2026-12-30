import {accessSync, constants, existsSync, readFileSync, statSync} from 'node:fs';
import {homedir} from 'node:os';
import {basename, delimiter, dirname, isAbsolute, join, resolve} from 'node:path';
import {agentRoles, checkSettings, normalize, readSetup} from './contracts.mjs';
import {manifest, read} from './storage.mjs';
import {argv} from './process.mjs';

export function literalWarnings(config) {
  const files = Object.keys(manifest(config.bundle));
  const contents = files.map(path => readFileSync(join(config.bundle, path), 'utf8'));
  const warnings = [];
  for (const [split, suites] of Object.entries(config.checks)) {
    if (!['visible', 'heldout'].includes(split)) continue;
    for (const suite of suites) {
      for (const row of read(join(config.checks.root, suite.cases))) {
        const text = [row.expected, row.scenario].filter(v => typeof v === 'string').join('\n');
        const quotes = new Set([...text.matchAll(/"([^"\n]+)"|“([^”\n]+)”/g)].map(m => m[1] ?? m[2]));
        for (const literal of quotes) {
          if (!contents.some(content => content.includes(literal))) warnings.push({split, caseId: row.id, literal});
        }
      }
    }
  }
  return warnings;
}

export function doctor(path) {
  const purpose = 'mnmx-harness doctor checks the settings file for mnmx-harness run, which builds a project from goals and test cases.';
  const raw = checkSettings(readSetup(path, purpose), path, true);
  if (raw?.checks === undefined) {
    const initialized = basename(resolve(path)) === 'loop.json';
    throw Error(purpose + ' ' + path + ' has no "checks" setting, so it is probably meant for the improvement loop. To check it, run ' +
      (initialized ? 'npx --no-install mnmx loop doctor' : 'npx --no-install mnmx-harness loop doctor ' + path) + '. To start a turn, run ' +
      (initialized ? 'npx --no-install mnmx loop' : 'npx --no-install mnmx-harness loop --turns 1') + '. Run them in the project folder.');
  }
  const config = normalize(raw, dirname(resolve(path)));
  const checks = [];
  function executable(role, name) {
    const paths = isAbsolute(name) ? [name] : (process.env.PATH ?? '').split(delimiter).map(dir => join(dir, name));
    const extensions = process.platform === 'win32' ? ['', ...(process.env.PATHEXT ?? '.EXE;.CMD').split(';')] : [''];
    const found = paths.flatMap(path => extensions.map(ext => path + ext)).find(p => {
      try { accessSync(p, constants.X_OK); return statSync(p).isFile(); } catch { return false; }
    });
    checks.push({role, executable: name, path: found ?? null, ok: Boolean(found)});
  }
  function stateDirectory(role, path) {
    let parent = resolve(path);
    while (!existsSync(parent) && dirname(parent) !== parent) parent = dirname(parent);
    try {
      accessSync(parent, constants.W_OK | constants.X_OK);
      if (!statSync(parent).isDirectory()) throw Error('Expected directory');
      checks.push({role, stateDirectory:path, ok:true});
    } catch (error) {
      checks.push({role, stateDirectory:path, ok:false, reason:error.message});
    }
  }
  for (const [role, agent] of Object.entries(config.agents)) {
    // Any other name is a person's note.
    if (!agent || !agentRoles.includes(role)) continue;
    if (agent.type === 'codex') stateDirectory(role, process.env.CODEX_HOME || join(homedir(), '.codex'));
    if (agent.type === 'pi') stateDirectory(role, process.env.PI_CODING_AGENT_DIR || join(homedir(), '.pi','agent'));
    executable(role, agent.type === 'command' ? argv(agent.command, {node:process.execPath})[0] : agent.executable ?? agent.type);
  }
  for (const suite of [...config.checks.visible, ...config.checks.heldout]) {
    executable(suite.id, argv(suite.command, {node:process.execPath, checks:config.checks.root})[0]);
  }
  const [major, minor] = process.versions.node.split('.').map(Number);
  const nodeSupported = major > 22 || major === 22 && minor >= 18;
  return {ok: nodeSupported && checks.every(c => c.ok), node: process.version, nodeSupported, checks,
    unanchoredQuotes: literalWarnings(config)};
}

export function summary(report) {
  const count = cases => cases ? cases.filter(row => row.status === 'pass').length + '/' + cases.length : '—';
  const rows = report.attempts.map((attempt, i) => {
    const transition = report.transitions[i - 1];
    const changes = transition ? ['+' + transition.visible.repaired.length, '-' + transition.visible.regressed.length,
      ...(transition.artifactUnchanged ? ['unchanged artifact'] : [])].join(' ') : '—';
    const review = attempt.unadjudicatedVisible?.length ? attempt.reviewVerdict + ' (' + attempt.unadjudicatedVisible.length + ' unexplained)' : attempt.reviewVerdict;
    return [attempt.attempt, count(attempt.visible), review, count(attempt.heldout), changes].join('\t');
  });
  return [report.status, 'Attempt\tVisible\tReview\tHeld-out\tVisible changes', ...rows,
    ...(report.status === 'exhausted' ? ['Repair budget exhausted. Start a new run in a new output directory.'] : [])].join('\n');
}
