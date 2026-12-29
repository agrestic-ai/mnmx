import {paced, remainingTime, workload} from './pacing.mjs';
import {channel} from 'node:diagnostics_channel';
import {accessSync, constants, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter, join, resolve} from 'node:path';
import {goal} from '@mnmx/engine';
import {refusedTools, runAgent} from './agents.mjs';
import {existing, normalizeAgent} from './contracts.mjs';
import {implementation, responseContract, validate} from './critique-contracts.mjs';
import {candidateIdentity,recordedUsage,usageSummary,verifierReceipt,verifierEnvironment,loopReceipt} from './review-evidence.mjs';
import {snapshotProject,changesSinceReview} from './critique-project.mjs';
import {balanceInstruction, directionContext, directionInstruction, loadCritique, runCritique} from './critique.mjs';
import {ownFile} from './plain-text.mjs';
import {argv, execute} from './process.mjs';
import {hash, ignoreFolder, lock, read, save} from './storage.mjs';

const checks = channel('mnmx.loop.check');

// The files that a person edits. Without a bundle the settings file holds the goals.
function withFiles(settings, path) {
  const {bundle} = settings.config;
  return {...settings, settingsFile: path, goalsFile: bundle ? resolve(settings.base, bundle, 'goals.json') : path};
}

async function loadProjectSettings(configFile, directory) {
  if (configFile) {
    const path = existing(configFile, 'settings file');
    return withFiles(await loadCritique(path), path);
  }
  for (const name of ['critique.config.mjs', 'critique.json', 'scripts/critique.config.mjs', 'mnmx-harness.json']) {
    const path = join(directory, name);
    if (existsSync(path)) return withFiles(await loadCritique(path), path);
  }
  const defaults = {version: 1, source: '.'};
  if (existsSync(join(directory, 'goals', 'goals.json'))) defaults.bundle = 'goals';
  else defaults.goals = [goal({
    id: 'project.behavior', statement: 'The project delivers the behavior it promises its users.',
    owner: 'role:maintainer', nextReview: {on: 'next loop turn'},
    critique: 'Trace a documented use case through its implementation and tests. Which concrete gap matters most to a user, and how could a small change be verified?',
  })];
  return withFiles(await loadCritique(join(directory, 'critique.json'), defaults));
}

/** Stop before any agent starts if PATH does not have the check's program. A path or a placeholder is not looked up. */
export function requireCheckProgram(config, project, settings) {
  const program = config.loopCheck?.[0];
  if (!program || /[\\/{}]/.test(program)) return;
  const windows = process.platform === 'win32';
  const env = {...process.env, ...verifierEnvironment(config)};
  const paths = Object.keys(env).filter(name => name === 'PATH' || windows && /^path$/i.test(name)).map(name => env[name]);
  const folders = (paths.length ? paths.join(delimiter) : '/usr/bin:/bin').split(delimiter);
  const installed = name => (windows ? [project, ...folders] : folders).some(folder => (windows ? ['', '.com', '.exe'] : ['']).some(ending => {
    const file = resolve(project, folder, name + ending);
    try { accessSync(file, constants.X_OK); return statSync(file).isFile(); } catch { return false; }
  }));
  if (!installed(program)) throw Error('Cannot find the program ' + JSON.stringify(program) + ', which "loopCheck" in ' + settings + ' runs. Install it or correct "loopCheck".' +
    (program === 'python' && installed('python3') ? ' This computer has python3, so write "python3" in its place.' : ''));
}

export async function checkProject(command, project, dir, timeoutMs, env = {}) {
  const checkDir = join(dir, 'check');
  mkdirSync(checkDir);
  checks.publish({directory:dir});
  try {
    await execute(command, {cwd: project, env, dir: checkDir, timeoutMs:remainingTime(timeoutMs)});
    return null;
  } catch (error) {
    const exitPath = join(checkDir, 'exit.json');
    if (!existsSync(exitPath)) throw error;
    const {code, signal, error: cause} = read(exitPath);
    // Interruptions and launch failures end the loop. A failed or timed-out check
    // can give the builder evidence about the implementation.
    const failedCheck = !cause && !signal && Number.isInteger(code) && code !== 0;
    if (!failedCheck && cause !== 'timeout') throw error;
    return {reason: error.message, command, code, signal, cause, directory: checkDir,
      stdoutTail: readFileSync(join(checkDir, 'stdout.log'), 'utf8').slice(-4000),
      stderrTail: readFileSync(join(checkDir, 'stderr.log'), 'utf8').slice(-4000)};
  }
}

async function verifyGoalChanges(before, loadSettings, acceptedIds) {
  try {
    const {definitions: after} = await loadSettings();
    const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changed = [...ids].filter(id => before[id] !== after[id]);
    const unexpected = changed.filter(id => !acceptedIds.includes(id));
    if (unexpected.length) return {reason: 'Restore goal definitions outside the accepted change: ' + unexpected.join(', ')};
    const missing = acceptedIds.filter(id => !changed.includes(id));
    if (missing.length) return {reason: 'Accepted goal revisions still missing: ' + missing.join(', ')};
    return null;
  } catch (error) {
    return {reason: 'Cannot verify the current goal graph: ' + error.message};
  }
}

export async function implement(settings, builder, project, review, turn, maxRepairs, loadSettings) {
  const {output, files, history} = review;
  const root = join(output.run, 'implementation');
  const decision = output.goalDecision;
  const accepted = decision?.proposalIndex != null;
  const action = accepted ? output.goalProposals[decision.proposalIndex] : review.repairAction ?? output.plan[0];
  const scope = accepted
    ? 'Apply only the accepted goal revision to the listed goal IDs. Verify the definition and its references now. Outcomes due in the future can remain pending.'
    : 'Work within the current goal definitions and acceptance criteria. Preserve them on this turn.';
  const findings = read(join(output.run, 'plan', 'request.json')).reviews.filter(r => action.goals.includes(r.goalId));
  const command = settings.config.loopCheck && argv(settings.config.loopCheck, {node: process.execPath, workspace: project}, '"loopCheck" in the settings file');
  const instructions = 'Respect existing user edits, project conventions, and the scope of the action. Leave changes in the working tree without committing, staging, pushing or deploying. Run the relevant local verification described by the plan. Report exactly what you ran and its result. Set verified to false if verification failed or could not be performed.';
  if (changesSinceReview(project, history, files, review.explicitPaths).length) throw Error('Project files changed during critique. Start a fresh turn.');

  const stages = [...(output.usage?.stages ?? [])];
  // From every attempt: a builder that knows of a refusal does not ask for the tool again.
  const refused = [];
  let previousFailure = review.previousFailure;
  for (let repair = 0; ; repair++) {
    const dir = repair === 0 ? root : join(root, 'repair-' + repair);
    mkdirSync(dir);
    // Claude Code refuses shell writes to the run folder of an initialized project, because it is inside .git.
    const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'mnmx-scratch-')));
    const task = previousFailure
      ? 'Recover from the previous verification failure. Inspect the existing edits and failure evidence, fix the cause within the original action, and rerun verification.'
      : 'Implement the selected action in the current project.';
    const context = {...directionContext(settings, action.goals),goalCatalog:join(output.run,'project-goals.json')};
    const hostCheck = !review.verify && review.item?.hostCheck;
    const instruction = task + ' ' + scope + ' ' + (review.verify
      ? 'Leave edits in the worktree. MNMX runs the registered verification commands. Leave all verifier launches to MNMX. Report implementation readiness in verified and explain any remaining issue in verification.'
      : instructions) + (review.item ? ' MNMX commits the work itself afterwards. In the summary, say what the change does and do not mention staging or committing.' : '') + (hostCheck ? ' The coordinator offers this independent check: '+hostCheck+
        '. Set needsHostCheck only when that check is needed and cannot run here. In that case leave the patch intact, set verified to false and name the check in verification. Avoid repeating a known environment failure.' : '') + (review.desktop === false ? ' Desktop launches are disabled for this project.' : '') +
      ' Put every scratch file in ' + scratch + ', using shell commands. This folder exists and is removed after your turn. Do not write scratch files directly in /tmp.' +
      ' ' + balanceInstruction + (context.direction ? ' ' + directionInstruction : '');
    const body = {kind: 'critique-implement', turn, attempt: repair + 1, workspace: project, revision: output.revision,
      action, findings, ...context, ...(review.item && {queueItem:review.item}), instruction, responsePath: join(dir, 'response.json'), ...(accepted && {goalDecision: decision}), ...(previousFailure && {previousFailure})};
    const requestHash = hash(JSON.stringify(body));
    const request = {...body, requestHash};
    const schema = responseContract(requestHash, hostCheck
      ? {...implementation,needsHostCheck:{type:'boolean'}} : implementation);
    save(join(dir, 'request.json'), request);
    save(join(dir, 'response-schema.json'), schema);
    const prompt = instruction + '\nReturn JSON matching the schema and copy requestHash verbatim.\n' + JSON.stringify(request);
    let tokens = null;
    try { await runAgent(builder, request, schema, prompt, {cwd: project, dir, timeoutMs: settings.timeoutMs,onUsage:value=>{tokens=value;},onRefused:tools=>refused.push(...tools)}); }
    // A failed session has used tokens too. The turn finds them through the critique run.
    catch (error) { throw Object.assign(error,{critiqueRun:output.run}); }
    finally {
      try { rmSync(scratch, {recursive: true, force: true}); }
      catch { /* A file left in the system's temporary folder is no reason to stop the turn. */ }
    }
    stages.push({stage:repair ? 'repair-'+repair : 'implementation',tokens});
    const response = read(body.responsePath);
    validate(schema, response);
    if (response.needsHostCheck) response.verified = false;
    const environment = verifierEnvironment(settings.config);
    const receipt = {claims:findings.flatMap(r=>r.assessments ?? []).map(claim=>({observed:'before the change',...claim})),usage:usageSummary(stages),environment,independentTest:null};
    if (command || review.verify) {
      const candidate = join(dir,'submitted');
      mkdirSync(candidate);
      const included = [...new Set([...Object.keys(files),...changesSinceReview(project,history,files,review.explicitPaths)])];
      snapshotProject(project,candidate,history,{include:included});
      Object.assign(receipt,{candidate,candidateDigest:candidateIdentity(candidate).digest,command:settings.config.loopCheck,timeoutMs:settings.timeoutMs});
    }
    let checkFailure = null;
    if ((response.verified || review.verify) && command) {
      try { checkFailure = await checkProject(command, project, dir, settings.timeoutMs,environment); }
      catch (error) {
        const exitPath = join(dir,'check','exit.json');
        // The check started, and an interruption stopped it.
        if (existsSync(exitPath) && !String(read(exitPath).error).startsWith('spawn ')) error.independentTest = {...verifierReceipt(join(dir,'check'),command,environment),exitCode:null};
        throw error;
      }
    }
    if (existsSync(join(dir,'check','exit.json'))) receipt.independentTest = review.lastTest = verifierReceipt(join(dir,'check'),command,environment);
    else if (review.lastTest) receipt.earlierTest = review.lastTest;
    if ((response.verified || review.verify) && !checkFailure) {
      checkFailure = await verifyGoalChanges(settings.definitions, loadSettings, decision?.affectedGoalIds ?? []);
    }
    const changed = changesSinceReview(project, history, files, review.explicitPaths);
    const result = {receipt,action, attempts: repair + 1, summary: response.summary, verification: response.verification, changed};
    if (review.verify && !checkFailure && changed.length) {
      checks.publish({directory:dir});
      const evidence = await review.verify(dir);
      result.evidence = evidence;
      if (evidence.failure) checkFailure = {reason:evidence.failure, evidence};
      else if (evidence.remaining.length) return {...result, status:'pending', reason:'Awaiting evidence: '+evidence.remaining.join(', ')};
    }
    if (response.verified && !checkFailure) {
      if (!changed.length) return {...result, status: 'blocked', reason: 'Implementation produced no change to the reviewed project files.' + refusedTools(refused)};
      return {...result, status: 'implemented'};
    }
    const reason = (checkFailure?.reason ?? response.verification) + refusedTools(refused);
    previousFailure = {reason, summary: response.summary, verification: response.verification, changed, check: checkFailure};
    save(join(dir, 'verification-failure.json'), previousFailure);
    if (response.needsHostCheck && changed.length)
      return {...result,status:'blocked',reason,needsHostCheck:true};
    if (repair >= maxRepairs) return {...result, status: 'blocked', reason};
  }
}

export async function critiqueLoop(configFile, {turns, goal: first, project: projectOption, maxRepairs: repairOption, ...options} = {}) {
  if (!Number.isSafeInteger(turns) || turns < 1) throw Error('--turns must be a positive integer, for example --turns 1');
  const project = existing(projectOption ?? process.cwd(), 'project folder');
  if (!statSync(project).isDirectory()) throw Error('Expected a project directory');
  const initialized = join(project, 'mnmx', 'loop.json');
  if (existsSync(initialized)) {
    if (configFile && existing(configFile, 'settings file') !== realpathSync(initialized)) {
      throw Error('This project uses a shared loop queue. Put reviewer, builder and check settings in mnmx/loop.json and rerun without a separate config.');
    }
    const {projectLoop} = await import('./project-loop.mjs');
    return projectLoop(project, {turns, goal:first, maxRepairs:repairOption, ...options});
  }
  const loadSettings = () => loadProjectSettings(configFile, project);
  const settings = await loadSettings();
  const {config} = settings;
  const maxRepairs = repairOption ?? config.maxRepairs ?? 2;
  if (!Number.isSafeInteger(maxRepairs) || maxRepairs < 0) throw Error('maxRepairs must be a nonnegative integer');
  const builder = normalizeAgent(structuredClone(config.agents?.builder ?? {type: 'codex'}), 'builder');
  if (config.loopCheck != null) requireCheckProgram(config, project, ownFile(settings.settingsFile));
  const root = join(project, '.mnmx', 'loops');
  mkdirSync(root, {recursive: true});
  ignoreFolder(root);
  const release = lock(root);
  try {
    const run = mkdtempSync(join(root, 'run-'));
    const report = {run, project, goalsFile: settings.goalsFile, settingsFile: settings.settingsFile, requestedTurns: turns, maxRepairs, turns: [], status: 'completed'};
    return await paced(config.limits, async () => {
      for (let turn = 1; turn <= turns; turn++) {
        const entry = {turn};
        let review;
        try {
          const current = turn === 1 ? settings : await loadSettings();
          const {eligible,definitions,goalDefinitions,projectDefinitions,direction,projectOutcome} = current;
          const turnSettings = {...settings,eligible,definitions,goalDefinitions,projectDefinitions,direction,projectOutcome};
          review = await runCritique(turnSettings, {...options, project, goal: turn === 1 ? first : undefined}, true);
          entry.critique = review.output.run;
          entry.reviewedGoals = review.output.reviewedGoals;
          entry.goalProposals = review.output.goalProposals;
          entry.receipt = review.output.receipt;
          if (review.output.goalDecision) entry.goalDecision = review.output.goalDecision;
          if (entry.goalDecision?.proposalIndex != null || review.output.plan.length) {
            Object.assign(entry, await implement(turnSettings, builder, project, review, turn, maxRepairs, loadSettings));
          }
          else if (review.output.captureWindow) Object.assign(entry,{status:review.output.status,captureWindow:review.output.captureWindow});
          else if (review.output.captureRequest) Object.assign(entry,{status:'awaiting-capture',captureRequest:review.output.captureRequest});
          else entry.status = entry.goalProposals.length ? 'proposed' : 'no-action';
        } catch (error) {
          entry.critique ??= error.critiqueRun;
          if (entry.critique) entry.receipt = {...entry.receipt,...(error.independentTest ? {independentTest:error.independentTest} : review?.lastTest && {earlierTest:review.lastTest}),usage:recordedUsage(entry.critique)};
          entry.status = 'blocked';
          entry.reason = String(error.message ?? error);
          if (review) entry.changed = changesSinceReview(project, review.history, review.files, review.explicitPaths);
        }
        report.turns.push(entry);
        save(join(run, 'turn-' + turn + '.json'), entry);
        if (['blocked','awaiting-capture','awaiting-capture-window'].includes(entry.status)) {
          report.status = entry.status;
          break;
        }
      }
      Object.assign(report,workload());
      save(join(run,'receipt.json'),loopReceipt(report));
      save(join(run, 'result.json'), report);
      return report;
    });
  } finally { release(); }
}
