import {artifacts,candidateIdentity,matchesReviewSnapshot,UnknownPlanArtifact,checkActionEvidence,planEvidenceInstruction,planCapture,recheckHistory,receiveCapture,requestCapture,resolveCitations,requiresEvidenceFollowUp,usageSummary,verifierEnvironment} from './review-evidence.mjs';
import * as engineApi from '@mnmx/engine';
import {goal, GoalGraph, hashOf} from '@mnmx/engine';
import {maintainProjectGoals} from '@mnmx/engine/stdlib';
import {reservation} from './pacing.mjs';
import {readdirSync,rmSync, accessSync, constants, statSync, lstatSync, chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, writeFileSync} from 'node:fs';
import {basename, delimiter, dirname, join, relative, resolve, sep} from 'node:path';
import {randomUUID} from 'node:crypto';
import {parseArgs, isDeepStrictEqual} from 'node:util';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {balanceInstruction, directionContext, directionInstruction, loadCritique} from './critique.mjs';
import {acceptance, captureInstruction, criterionFields, goalDecision, implementation, responseContract, synthesis, validate, withPlanChecks} from './critique-contracts.mjs';
import {ignoringRepository,snapshotProject} from './critique-project.mjs';
import {existing} from './contracts.mjs';
import {candidateOptions, inspectCases, patchBetween, verifyCopy,interruptedBy} from './candidate.mjs';
import {argv,execute} from './process.mjs';
import {correctedWindow,recoverCaptureWindow} from './capture-recovery.mjs';
import {diagnoseRun,driverAttempts,runningDriver} from './run-doctor.mjs';
import {cloneTree,hash,lock, manifest, read, save, verify} from './storage.mjs';
import {gatherEvidence,goalHistory,rankGoals} from './supervised-context.mjs';
import {projectSettings} from '@mnmx/engine/project';

// The run's clock starts when its first answer is accepted.
const due = s => s.deadline ?? Infinity;

function persist(state) {
  const tmp = join(state.run, randomUUID() + '.tmp');
  writeFileSync(tmp, JSON.stringify(state, null, 2));
  renameSync(tmp, join(state.run, 'state.json'));
}

function integer(value, fallback, name, minimum) {
  const n = value ?? fallback;
  if (!Number.isSafeInteger(n) || n < minimum) throw Error('Invalid ' + name);
  return n;
}

function isApplicationBinding(outcome) {
  return outcome && typeof outcome === 'object' &&
    ['goal','decisionId','config'].every(key => typeof outcome[key] === 'string' && outcome[key].trim());
}

function checkedConfig(path, settings, project) {
  const raw = settings.config;
  let candidate = raw.candidate;
  let trackedOnly = false;
  if (!candidate && raw.scope.include) candidate = raw.scope;
  if (!candidate) {
    let tracked;
    try {
      tracked = execFileSync('git',['ls-files','--cached','-z','--','.'],{cwd:project,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:1 << 30}).split('\0').filter(Boolean);
    } catch (error) {
      const said = String(error.stderr ?? '').trim();
      if (!/not a git repository/i.test(said)) throw Error('Git could not list the tracked files: '+(said || error.message));
      throw Error('This command reviews the files that Git tracks, and '+project+' is not in a Git repository. Run git init and commit your files, or list the files under candidate.include in '+path+'.');
    }
    if (!tracked.length) throw Error('Git tracks no files in '+project+', so there is nothing to review. This command is for a supervised loop, where your own agent session answers each step. For an ordinary turn, run npx --no-install '+
      (basename(path) === 'loop.json' ? 'mnmx loop' : 'mnmx-harness loop --turns 1')+' in the project folder. For a supervised loop, run this command in the project folder without a file name after you commit your files, or list the files under candidate.include in '+path+'.');
    candidate = {include:tracked,exclude:raw.scope.exclude};
    trackedOnly = true;
  }
  const options = candidateOptions(candidate);
  const limits = raw.limits ?? {};
  if (limits.reserve) argv(limits.reserve, {});
  const goalLimit = Math.min(integer(raw.budget,1,'budget',1),integer(limits.goals,Number.MAX_SAFE_INTEGER,'limits.goals',0));
  const maxRepairs = integer(raw.maxRepairs,2,'maxRepairs',0);
  if (raw.loopCheck) argv(raw.loopCheck, {}, '"loopCheck" in '+path);
  if (raw.smokeCheck) argv(raw.smokeCheck, {});
  const evidence = (raw.evidence ?? []).map(e => {
    if (typeof e?.id !== 'string' || !/^[a-zA-Z0-9][\w-]*$/.test(e.id)) throw Error('Each evidence command needs an ID of letters, digits, - and _');
    argv(e.command,{});
    return {id:e.id,command:e.command,maxBytes:integer(e.maxBytes,200000,'evidence maxBytes',1),timeoutMs:integer(e.timeoutMs,120000,'evidence timeoutMs',1)};
  });
  if (new Set(evidence.map(e => e.id)).size !== evidence.length) throw Error('Evidence IDs must be unique');
  if (raw.acceptanceReview !== undefined && typeof raw.acceptanceReview !== 'boolean') throw Error('Invalid acceptanceReview');
  const acceptanceReview = raw.acceptanceReview !== false;
  if (!['start','first-answer',undefined].includes(limits.clock)) throw Error('limits.clock must be start or first-answer');
  return {...options, verifierEnv:verifierEnvironment(raw), trackedOnly, bundlePath:raw.bundle && resolve(dirname(path),raw.bundle,'goals.json'), replayCases:raw.replayCases ?? [], loopCheck:raw.loopCheck, smokeCheck:raw.smokeCheck, acceptanceReview, evidence,
    ...(isApplicationBinding(raw.outcome) && {outcome:raw.outcome}),
    goalLimit, maxSessions:integer(limits.sessions, goalLimit+3+maxRepairs+(acceptanceReview ? 1+maxRepairs : 0), 'limits.sessions', 0),
    maxRepairs, elapsedMs:integer(limits.elapsedMs, 3600000, 'limits.elapsedMs', 1),
    clock:limits.clock ?? 'start',
    reserve:limits.reserve, commandTimeoutMs:settings.timeoutMs};
}

function makeView(state, from = 'baseline', to = 'inspection', files = state.files) {
  const path = join(state.run, to);
  cloneTree(join(state.run,from), path);
  for (const file of Object.keys(files)) chmodSync(join(path,file), 0o444 | (statSync(join(path,file)).mode & 0o111));
  // Evidence is readable beside the sources but is not a source: it is outside the manifest, the candidate and the patch.
  if (to === 'inspection') for (const c of Object.values(state.captures ?? {}).filter(c => c.evidence)) {
    mkdirSync(join(path,'.evidence'),{recursive:true});
    copyFileSync(c.path,join(path,'.evidence',c.id.slice(9)+'.txt'));
    chmodSync(join(path,'.evidence',c.id.slice(9)+'.txt'),0o444);
  }
}

// The plan action being built: an accepted goal proposal, else the first planned action.
const actionOf = s => s.decision?.proposalIndex != null ? s.plan.goalProposals[s.decision.proposalIndex] : s.plan.plan[0];

const checkInstruction = 'An action may carry a check: {command:[argv...], expectBefore:"fail" (default) or "pass"}. Send check: null for none; a null expectBefore means "fail". The harness runs it in a fresh copy of the unchanged project and of the candidate, using only the placeholders {node}, {workspace} and {scratch}. It should fail before the change and pass after it; use expectBefore "pass" for a guard that must keep passing.';

function responseSchema(s) {
  const fields = s.stage === 'review' ? criterionFields(s.goals[s.reviews.length].acceptance,s.claimPlans)
    : s.stage === 'plan' ? synthesis(s.reviews.map(r => r.goalId),s.claimPlans,s.claimPlans,true) : s.stage === 'goal-decision' ? goalDecision(s.plan.goalProposals) : s.stage === 'acceptance' ? acceptance : implementation;
  return responseContract(s.token, fields);
}

function handoff(s) {
  if (s.status !== 'pending') return {run:s.run, status:s.status, reason:s.reason, nextEligibleAt:s.nextEligibleAt, captureRequest:s.captureRequest, ...(s.captureWindow && {captureWindow:s.captureWindow,token:s.token}), report:s.report};
  const writable = ['implementation','repair'].includes(s.stage);
  const reviewing = s.stage === 'acceptance';
  const action = writable || reviewing ? actionOf(s) : undefined;
  const goal = s.stage === 'review' ? s.goals[s.reviews.length] : undefined;
  const ids = goal ? [goal.id] : action ? [...action.goals,...s.decision?.affectedGoalIds ?? []] : s.reviews.map(r=>r.goalId);
  const context = s.projectContext?.direction ? {...s.projectContext,goals:s.projectContext.goals.filter(g=>ids.includes(g.id))} : s.projectContext ?? {};
  const catalog = reviewing ? artifacts(s.candidateFiles,{},'candidate') : artifacts(s.files,s.captures);
  const instructions = {
    review:'Inspect the snapshot. Cite registered files and captures using the exact artifactId from artifacts and an observation. Report each substantiated claim separately from unresolved claims in assessments. Every criterion needs either demonstrated with evidence or an unverified question. Use unknown when the available capture cannot establish timing or eligibility. Report the gap and next step.',
    plan:'Name one contract, one testable claim and the available evidence IDs for each action. Prioritize actions for the reviewed gaps. Carry unresolved evidence in the summary as follow-up when there is no supported material gap. Put changes to goal definitions in goalProposals.' + (s.stage === 'plan' && s.claimPlans ? ' ' + captureInstruction + ' ' + planEvidenceInstruction(catalog,'the handoff artifacts array') + ' ' + checkInstruction : ''),
    'goal-decision':'Choose a proposed goal revision and its affected goal IDs, or defer it with a reason.',
    implementation:'Edit only the issued candidate within the declared source paths. Return your verification result; the harness runs configured checks in fresh copies.',
    repair:'Use the previous check evidence, plan check results and acceptance findings to repair the candidate within the selected action.',
    acceptance:'Read the change in candidate.patch against every criterion of the goal and the plan action. Confirm the planned action was done. Look for anything the change removed, weakened or broke that the criteria or the plan said to keep. Cite each finding with an exact file in the candidate workspace, using the exact artifactId from artifacts. Report what you could not check in unverified. Set accepted to true only when there are no findings.',
  };
  const correction = s.stage === 'plan' && s.planCorrection;
  const history = s.stage === 'review' ? s.histories?.[goal.id] : s.stage === 'plan' ? s.histories?.[s.goals[0].id] : undefined;
  const historyNote = !history?.open.length ? '' : s.stage === 'review' ? ' Check whether each item in history.open still holds and say which do not.' : ' Prefer finishing an item in history.open over starting something new when it addresses the reviewed gap.';
  const instruction = instructions[s.stage] + historyNote + (correction ? ' ' + correction.error + ' Reconsider the rejected plan and return the complete corrected plan.' : '') + (s.rejection ? ' The previous answer was rejected: ' + s.rejection + ' Return a corrected answer.' : '') + (context.projectGoals ? ' '+balanceInstruction : '') + (context.direction ? ' ' + directionInstruction : '');
  return {run:s.run, status:s.status, instruction, stage:s.stage, token:s.token, workspace:join(s.run,writable ? 'candidate' : reviewing ? 'acceptance' : 'inspection'),
    artifacts:catalog, captures:s.captures, writable, manifest:join(s.run,'manifest.json'), verificationRoot:s.run, environment:s.environment, responseSchema:responseSchema(s), goal, ...context,
    ...(history && {history}), ...(['review','plan'].includes(s.stage) && s.missingEvidence?.length && {missingEvidence:s.missingEvidence}), ...(s.stage === 'review' && !s.reviews.length && s.queue?.length && {queue:s.queue}),
    reviews:['plan','goal-decision'].includes(s.stage) ? s.reviews : undefined, proposals:s.stage === 'goal-decision' ? s.plan.goalProposals : undefined,
    decision:s.decision, action, ...(correction && {correction}),
    ...(reviewing && {goalCriteria:s.goals.filter(g => ids.includes(g.id)).map(({id,statement,acceptance}) => ({id,statement,acceptance})), candidate:{patch:join(s.run,'candidate.patch'),baseline:join(s.run,'baseline'),
      checks:{passed:s.verification.passed,directory:s.verification.directory,results:s.verification.results.map(({id,passed,directory,error}) => ({id,passed,directory,error}))},planChecks:s.planChecks}}),
    failure:writable ? s.failure : undefined, earlyEdits:writable ? s.earlyEdits : undefined, prematureCandidate:writable ? s.prematureCandidate : undefined, sessions:s.sessions, deadline:s.deadline ?? null, remainingMs:s.deadline == null ? s.elapsedMs : Math.max(0,s.deadline-Date.now()), ...(s.rejection && {rejection:s.rejection})};
}

// The patch names files baseline/X and submitted-ID/X, so it needs -p2 and the project's place in its repository.
function applyCommand(project, patch) {
  const git = (...a) => {try {return execFileSync('git',['-C',project,...a],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();} catch {return null;}};
  const root = git('rev-parse','--show-toplevel'), prefix = (git('rev-parse','--show-prefix') ?? '').replace(/\/$/,'');
  const args = root ? ['-C',root,'apply','-p2',...prefix ? ['--directory='+prefix] : [],patch] : ['-C',project,'apply','-p2',patch];
  const argv = ['git',...args];
  return {argv, command:argv.map(a => /^[\w@%+=:,.\/-]+$/.test(a) ? a : "'"+a.replace(/'/g,"'\\''")+"'").join(' ')};
}

// Run the project check on the unchanged baseline once per run, so a check that cannot run is not blamed on the candidate.
// An interrupted check, or one the run's time limit stopped, is no result: nothing is saved.
// An interruption returns {interrupted:true} so the caller can stop the run; a time limit returns null.
async function checkBaseline(s, source = join(s.run,'baseline')) {
  if (!s.loopCheck) return null;
  if (!s.baselineCheck) {
    const limited = due(s) - Date.now() <= s.commandTimeoutMs;
    const result = await verifyCopy({...s,replayCases:[]},source,s.run,'loop',due(s));
    const row = result.results[0];
    const error = row.error ?? '';
    if (!result.passed && interruptedBy(error)) return {interrupted:true};
    if (!result.passed && (error === 'Elapsed time limit reached' || limited && /^Process failed: timeout;/.test(error))) return null;
    s.baselineCheck = {passed:result.passed,directory:result.directory,...!result.passed && {reason:'The check '+s.loopCheck.join(' ')+' fails on the unchanged project (exit '+(/Process failed: ([^;\n]+)/.exec(row.error ?? '')?.[1] ?? 'unknown')+'), so it cannot judge a candidate. This is a configuration problem: the check may refer to files outside the project copy, which holds only the declared source paths. Evidence: '+row.directory}};
  }
  return s.baselineCheck;
}

// Run the action's own check on the unchanged project (once per run) and on the candidate.
// An attempt the time limit stopped is marked cutOff. It is not a verdict, and a cut-off baseline is not kept.
async function runPlanCheck(s, source, settings = s, deadline = due(s)) {
  const check = actionOf(s)?.check;
  if (!check) return [];
  const config = {...settings,loopCheck:check.command,replayCases:[]};
  const attempt = async (from, limit) => {
    const limited = limit - Date.now() <= config.commandTimeoutMs;
    const result = await verifyCopy(config,from,s.run,'loop',limit);
    const error = result.results[0].error ?? '';
    const timedOut = !result.passed && /^Process failed: timeout;/.test(error);
    const interrupted = !result.passed && interruptedBy(error);
    const cutOff = !result.passed && (error === 'Elapsed time limit reached' || limited && timedOut);
    if (interrupted) return {passed:false,exit:'interrupted',directory:result.results[0].directory,interrupted:true};
    return {passed:result.passed,exit:result.passed ? 0 : cutOff ? 'cut off' : /Process failed: ([^;\n]+)/.exec(error)?.[1] ?? 'unknown',directory:result.results[0].directory,...cutOff ? {cutOff} : timedOut && {stoppedByTimeLimit:true}};
  };
  // The saved result belongs to the command and the settings it ran under.
  const sorted = o => Object.fromEntries(Object.entries(o ?? {}).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0));
  const key = hashOf({command:check.command,env:sorted(settings.verifierEnv),scratch:[...new Set(settings.scratchEnv ?? [])].sort()}), expectBefore = check.expectBefore ?? 'fail';
  s.planBaselines ??= {};
  let before = s.planBaselines[key];
  if (!before || before.cutOff || ['interrupted','aborted'].includes(before.exit)) {
    // The unchanged project gets at most half of the time left, so a hang there cannot keep the change from being judged.
    before = await attempt(join(s.run,'baseline'),Date.now()+(deadline-Date.now())/2);
    // Whoever interrupted the check wants the run to stop, so the check does not start again on the candidate.
    if (before.interrupted) return [{command:check.command,expectBefore,before,status:'cut-off'}];
    if (!before.cutOff) s.planBaselines[key] = before;
  }
  const after = await attempt(source,deadline), cutOff = after.cutOff || after.interrupted;
  if (before.cutOff && !cutOff) before = {...before,cutOff:undefined,passed:false,exit:'stopped by the time limit',stoppedByTimeLimit:true};
  return [{command:check.command,expectBefore,before,after,status:cutOff ? 'cut-off' : !after.passed ? 'failed' : before.stoppedByTimeLimit || before.passed !== (expectBefore === 'pass') ? 'not-distinguishing' : 'confirmed'}];
}

function cutOffReason(checks) {
  return checks.some(c => c.after?.interrupted || c.before?.interrupted) ? 'The plan check was interrupted.' : 'Elapsed time limit reached';
}

function repairOrBlock(s, failure, reason) {
  s.failure = failure;
  if (s.repairs >= s.maxRepairs) return finish(s,'blocked',reason);
  s.repairs++;
  return transition(s,'repair');
}

function writeReceipt(s) {
  const tmp = join(s.run,randomUUID()+'.tmp');
  writeFileSync(tmp,JSON.stringify(s.report.receipt,null,2));
  renameSync(tmp,join(s.run,'receipt.json'));
}

function finish(s, status, reason) {
  s.status = status;
  s.reason = reason;
  const answered = (s.stageUsage ?? []).filter(u => u.answeredBy);
  const separate = ['review','plan',...(s.stageUsage ?? []).some(u => u.stage === 'acceptance') ? ['acceptance'] : []].every(stage => answered.some(u => u.stage === stage)) && answered.every(u => u.answeredBy === 'driver');
  const done = ['implemented','implemented-unverified'].includes(status);
  const acceptance = s.acceptance ?? (done && s.acceptanceReview === false ? {ran:false,reason:'The profile sets acceptanceReview to false.'} : undefined);
  const planChecks = s.planChecks?.length ? s.planChecks : undefined;
  s.report = {status, reason, run:s.run, workload:{sessions:s.sessions,goals:s.reviews.length,repairs:s.repairs,elapsedMs:s.deadline == null ? 0 : Date.now()-(s.deadline-s.elapsedMs)}, retryOf:s.retryOf, reviewed:s.reviews, plan:s.plan, decision:s.decision,
    baseline:join(s.run,'baseline'), manifest:join(s.run,'manifest.json'), stages:join(s.run,'stages'), reportedVerification:s.builderResponse?.verification,
    implemented:s.patch ? {patch:s.patch, candidate:s.submitted, baseline:join(s.run,'manifest.json')} : null,
    ...(done && s.patch && {apply:applyCommand(s.project,s.patch)}), ...(s.landed && {landed:s.landed}),
    verifiedInIsolation:['implemented','verified'].includes(status) && s.verification?.passed && s.verification.results.length ? s.verification.directory : null,
    baselineReplay:s.baselineReplay?.directory, checks:s.verification?.directory, acceptance, planChecks,
    observedLive:[], unresolved:[...s.reviews.flatMap(r => Object.values(r.criteria ?? {}).flatMap(c => c.unverified ? [c.unverified] : [])),
      ...(status === 'implemented-unverified' ? ['No independent verification command or replay case was configured.'] : []),
      ...s.acceptance?.accepted === false ? s.acceptance.findings.map(f => f.problem) : [],
      ...done && s.acceptance?.accepted !== true ? (s.rejectedCandidates ?? []).filter(r => !r.cleared && r.candidateDigest !== s.candidateDigest).flatMap(r => r.findings.map(f => 'Found in an earlier candidate and not reviewed since: '+f.problem)) : [], ...s.acceptance?.unverified ?? [], ...acceptance?.ran === false ? ['No review of the candidate against the goal was run.'] : [],
      ...(planChecks ?? []).filter(c => c.status === 'not-distinguishing').map(c => 'The plan check '+c.command.join(' ')+(c.before.stoppedByTimeLimit ? ' was stopped by the time limit on the unchanged project, so it is not known whether it passes there.' : c.expectBefore === 'pass' ? ' failed on the unchanged project, so it does not show the change kept that behavior.' : ' also passed on the unchanged project, so it does not show the change did anything.')),
      ...(reason ? [reason] : []), ...(answered.length && !separate ? ['Review and build may have been answered by the same agent.'] : []), ...(s.plan?.goalProposals ?? []).filter((_,i) => !done || i !== s.decision?.proposalIndex).map(p => p.action), ...(s.plan?.plan ?? []).slice(done && s.decision?.proposalIndex == null ? 1 : 0).map(p => p.action)]};
  s.report.receipt = {...(s.scheduleKey !== undefined && {schedule:{key:s.scheduleKey,startedBy:s.scheduledBy ?? null,completedBy:process.env.CODEX_THREAD_ID ?? null}}),candidateDigest:s.candidateDigest ?? null, usage:usageSummary(s.stageUsage ?? []), independence:separate ? 'separate' : 'unseparated', ...(acceptance && {acceptance}), ...(planChecks && {planChecks}), ...(s.landed && {landed:s.landed}),
    evidenceFollowUps:[...s.reviews.flatMap(r=>r.evidenceFollowUps ?? []),...s.plan?.evidenceFollowUps ?? []],verificationHistory:s.verdicts ?? [], checks:s.verification?.results ?? [], independentTest:s.verification?.results?.length ? s.verification.passed ? 'passed' : 'failed' : 'unknown',
    claims:[...s.reviews.flatMap(r=>r.assessments ?? []),...(s.verification?.results ?? []).flatMap(r=>(r.assertions ?? []).map(a=>({claim:a.key,status:a.passed?'passed':'failed',verifier:r.id,output:r.stdout}))),
      ...Object.values(s.captures ?? {}).map(c=>({claim:'Acquired '+c.request.source,status:'passed',artifactId:c.id})),
      ...s.reviews.flatMap(r=>Object.entries(r.criteria ?? {}).flatMap(([id,c])=>[
        ...(c.demonstrated ? [{criterion:r.goalId+'#'+id,claim:c.demonstrated,status:'demonstrated',evidence:c.evidence}] : []),
        ...(c.unverified ? [{criterion:r.goalId+'#'+id,claim:c.unverified,status:'unknown'}] : [])]))]};
  persist(s);
  writeReceipt(s);
  return handoff(s);
}

async function admit(s) {
  if (Date.now() >= due(s)) return finish(s,'blocked','Elapsed time limit reached');
  if (s.status === 'pending') return handoff(s);
  if (s.sessions >= s.maxSessions) return finish(s,'blocked','Session limit reached before ' + s.stage);
  if (s.nextEligibleAt && Date.now() < Date.parse(s.nextEligibleAt)) return handoff(s);
  if (s.reserve) {
    let response;
    try { response = await reservation(s.reserve,{stage:s.stage,token:s.token,run:s.run,sessions:s.sessions,deadline:s.deadline ?? null},
      s.run,s.run,Math.max(1,Math.min(s.commandTimeoutMs,due(s)-Date.now())));
    } catch (error) {return finish(s,'blocked',error.message);}
    if (!response.allowed) {
      if (Date.parse(response.nextEligibleAt) >= due(s)) return finish(s,'blocked','Next eligibility '+response.nextEligibleAt+' exceeds run deadline');
      Object.assign(s,{status:'waiting',nextEligibleAt:response.nextEligibleAt,reason:response.reason ?? 'Reservation deferred'});
      persist(s);
      return handoff(s);
    }
  }
  if (Date.now() >= due(s)) return finish(s,'blocked','Elapsed time limit reached');
  if (s.stage === 'implementation' && !s.continuingCandidate) {
    if (existsSync(join(s.run,'candidate'))) {
      const retained = 'premature-' + randomUUID();
      renameSync(join(s.run,'candidate'),join(s.run,retained));
      s.prematureCandidate = join(s.run,retained);
    }
    verify(join(s.run,'baseline'),s.files);
    cloneTree(join(s.run,'baseline'), join(s.run,'candidate'));
  }
  delete s.continuingCandidate;
  Object.assign(s,{sessions:s.sessions+1,status:'pending',reason:null,nextEligibleAt:null});
  const stages = join(s.run,'stages');
  mkdirSync(stages,{recursive:true});
  s.stageUsage?.push({stage:s.stage,token:s.token,tokens:null});
  const request = handoff(s);
  if (!existsSync(join(stages,s.token+'.json'))) save(join(stages,s.token+'.json'),request);
  persist(s);
  return request;
}

function transition(s, stage) {
  delete s.rejection;
  Object.assign(s,{stage,token:randomUUID(),status:'ready',nextEligibleAt:null});
  persist(s);
  return admit(s);
}

export async function startSupervised(path, options = {}) {
  path = existing(path,'settings file');
  const settings = await loadCritique(path);
  const project = realpathSync(options.project ?? resolve(dirname(path),settings.config.source ?? '.'));
  const c = checkedConfig(path,settings,project);
  const root = join(project,'.mnmx','supervised');
  mkdirSync(root,{recursive:true});
  if (options.key === undefined) return createRun(path, settings, project, c, root, options);
  if (typeof options.key !== 'string' || !options.key.trim()) throw Error('Expected a scheduling key');
  const slot = join(root,'schedules',hashOf([path,options.key]));
  mkdirSync(slot,{recursive:true});
  const unlockSlot = lock(slot);
  try {
    const pointer = join(slot,'run.json');
    const identity = {key:options.key,profile:path,goal:options.goal ?? null,retry:options.retry ? realpathSync(options.retry) : null};
    if (existsSync(pointer)) {
      const saved = read(pointer);
      if (!isDeepStrictEqual(saved.identity,identity)) throw Error('Scheduling key already used with different inputs');
      return await supervisedAction(saved.run);
    }
    return await createRun(path, settings, project, c, root, options, run => save(pointer,{identity,run}));
  } finally { unlockSlot(); }

}

// Eligible goals in review order. A named goal, else the profile's goal, goes first.
function rankProject(settings, project, goal) {
  const first = goal ?? settings.config.goal;
  if (first && !settings.eligible.some(g => g.id === first)) throw Error('Unknown goal: '+first);
  const history = goalHistory(project);
  return {history,ranking:rankGoals(settings.eligible,history,first,goal ? 'Requested goal' : 'Profile goal')};
}

async function nextGoals(path, projectOption, goal) {
  path = existing(path,'settings file');
  const settings = await loadCritique(path);
  return rankProject(settings,realpathSync(projectOption ?? resolve(dirname(path),settings.config.source ?? '.')),goal).ranking;
}

// The project queue's eligible items, read only. A supervised run does not claim them.
function queueItems(project) {
  try { return existsSync(join(project,'mnmx','loop.json')) ? projectSettings(project).items.map(({id,goal,expects}) => ({id,goal,expects})) : undefined; }
  catch { return undefined; }
}

// Evidence output enters the run as an artifact only when its command succeeds; the rest is listed as missing.
async function registerEvidence(s) {
  s.captures ??= {};
  s.missingEvidence = [];
  for (const e of await gatherEvidence(s.evidence,s.project,join(s.run,'evidence'),s.verifierEnv)) {
    if (!e.ok) { s.missingEvidence.push({id:e.id,reason:e.error ?? 'Exit '+e.exitCode,header:e.header}); continue; }
    s.captures['evidence:'+e.id] = {id:'evidence:'+e.id,path:e.path,sha256:e.sha256,request:{id:'evidence-'+e.id,source:'evidence:'+e.id},fetchedAt:e.startedAt,evidence:true};
  }
}

async function createRun(path, settings, project, c, root, options, register) {
  const run = realpathSync(mkdtempSync(join(root,'run-')));
  const release = lock(run);
  try {
    const baseline = join(run,'baseline');
    mkdirSync(baseline);
    const {files, revision} = snapshotProject(project,baseline,root,c.scope);
    inspectCases(c.replayCases,files);
    const retried = options.retry && read(join(realpathSync(options.retry),'state.json'));
    const {ranking,history} = rankProject(settings,project,options.goal ?? retried?.goals?.[0]?.id);
    const goals = ranking.map(r => settings.eligible.find(g => g.id === r.goal)).slice(0,c.goalLimit);
    const modes = Object.fromEntries(Object.keys(files).map(p => [p,statSync(join(baseline,p)).mode & 0o777]));
    const scratch = join(run,'scratch');
    mkdirSync(scratch);
    const environment = Object.fromEntries(c.scratchEnv.map(key=>[key,scratch]));
    const s = {...c,run,project,path,goals,files,modes,revision,environment,startedAt:new Date().toISOString(),sessions:0,repairs:0,reviews:[],answers:[],...(c.clock !== 'first-answer' && {deadline:Date.now()+c.elapsedMs})};
    s.histories = Object.fromEntries(goals.filter(g => history.has(g.id)).map(g => [g.id,history.get(g.id)]));
    s.queue = queueItems(project);
    if (c.evidence.length) await registerEvidence(s);
    s.projectContext = directionContext(settings,settings.goalDefinitions.map(g=>g.id));
    s.projectContext.goalCatalog = join(run,'project-goals.json');
    save(s.projectContext.goalCatalog,settings.projectDefinitions);
    if (options.key !== undefined) s.scheduledBy = process.env.CODEX_THREAD_ID;
    s.claimPlans = true;
    s.stageUsage = [];
    s.maintenance = settings.eligible.some(g=>g.id === maintainProjectGoals().id && g.state === 'active');
    if (c.bundlePath && Object.hasOwn(files,relative(project,c.bundlePath))) s.bundleFile = relative(project,c.bundlePath);
    if (options.retry) {
      const prior = retried;
      if (prior.status !== 'blocked' || prior.project !== project || prior.path !== path || prior.goals[0]?.id !== goals[0]?.id) throw Error('Retry must refer to a blocked attempt for this project, config and goal');
      s.retryOf = prior.run;
    }
    makeView(s);
    save(join(run,'manifest.json'),{project,revision,files,modes,environment,candidate:join(run,'candidate'),verificationRoot:run});
    if (goals.length && c.replayCases.length) s.baselineReplay = await verifyCopy(s,baseline,run,true,due(s));
    Object.assign(s,{stage:'review',token:randomUUID(),status:'ready',scheduleKey:options.key});
    if (!goals.length) {
      const result = finish(s,'blocked','Goal investigation limit reached');
      register?.(run);
      return result;
    }
    persist(s);
    register?.(run); // Publish the run before making its first reservation.
    return await admit(s);
  } finally { release(); }
}

function checkReview(answer) {
  if ((answer.gap === null) !== (answer.nextStep === null)) throw Error('A gap needs a next step');
  const entries = Object.entries(answer.criteria ?? {});
  const ids = test => entries.filter(([,c]) => test(c)).map(([id]) => id).join(', ');
  const empty = ids(c => !c.demonstrated && !c.unverified), bare = ids(c => (c.demonstrated || c.build) && !c.evidence.length);
  if (empty || bare) throw Error([empty && 'Criterion '+empty+': give either demonstrated with evidence or an unverified question, not neither.',
    bare && 'Criterion '+bare+': a demonstrated or build claim needs at least one evidence citation.'].filter(Boolean).join(' '));
}

function recordAnswer(s,answer) {
  s.deadline ??= Date.now()+s.elapsedMs;
  const path = join(s.run,'stages',s.token+'-response.json');
  if (!existsSync(path)) save(path,answer);
  else if (!isDeepStrictEqual(read(path),answer)) throw Error('A different answer already exists for this token');
}

async function respond(s, answer, by = 'session') {
  const digest = hashOf(answer);
  if (s.answers.includes(digest)) return ['ready','waiting','pending'].includes(s.status) ? admit(s) : handoff(s);
  if (s.status !== 'pending') throw Error('No open response for this run');
  if (Date.now() >= due(s)) return finish(s,'blocked','Elapsed time limit reached');
  validate(responseSchema(s),s.stage === 'plan' ? withPlanChecks(answer) : answer);
  const entry = s.stageUsage?.find(u => u.token === s.token);
  if (entry) entry.answeredBy ??= by;
  verify(join(s.run,'baseline'),s.files);
  if (['review','plan','goal-decision'].includes(s.stage)) {
    const view = manifest(join(s.run,'inspection'));
    for (const name of Object.keys(view)) if (name.startsWith('.evidence/')) delete view[name];
    if (!isDeepStrictEqual(view,s.files)) {
      rmSync(join(s.run,'inspection','.evidence'),{recursive:true,force:true});
      const retained = 'early-' + randomUUID();
      renameSync(join(s.run,'inspection'),join(s.run,retained));
      s.earlyEdits = join(s.run,retained+'.patch');
      patchBetween(s.run,'baseline',retained,s.earlyEdits);
      makeView(s);
      persist(s);
      throw Error('Inspection edits retained at '+s.earlyEdits+'. Baseline restored. Inspect it and resubmit the response.');
    }
  }
  if (s.stage === 'review') {
    const resolved = structuredClone(answer);
    resolveCitations(resolved,artifacts(s.files,s.captures),
      citation=>matchesReviewSnapshot(citation,s.files,s.captures,join(s.run,'baseline')), 'Citation does not match baseline');
    checkReview(resolved);
    recordAnswer(s,answer);
    s.reviews.push({...resolved,goalId:s.goals[s.reviews.length].id});
    s.answers.push(digest);
    return transition(s,s.reviews.length < s.goals.length && !answer.readyToPlan ? 'review' : 'plan');
  }
  if (s.stage === 'plan') {
    const gaps = new Set(s.reviews.filter(r => r.gap !== null).map(r => r.goalId));
    const steps = [...answer.plan,...answer.goalProposals];
    for (const {check} of steps) if (check) {
      argv(check.command,{});
      const refused = check.command.find(x => /\{(baseline|input)\}/.test(x) || /^\{\w+\}$/.test(x) && !['{node}','{workspace}','{scratch}'].includes(x));
      if (refused !== undefined) throw Error('A plan check may use only the placeholders {node}, {workspace} and {scratch}; refused: '+refused);
    }
    const deferredCapture = answer.acquire && !gaps.size && requiresEvidenceFollowUp(s.reviews);
    if (answer.acquire && !deferredCapture) {
      if (steps.length) throw Error('Acquire evidence before dispatching actions');
      planCapture(s,answer.acquire);
      recordAnswer(s,answer);
      s.answers.push(digest);
      persist(s);
      return handoff(s);
    }
    if (s.claimPlans) {
      try {
        checkActionEvidence(answer,artifacts(s.files,s.captures),'the handoff artifacts array');
      } catch (error) {
        if (!(error instanceof UnknownPlanArtifact)) throw error;
        recordAnswer(s,answer);
        s.answers.push(digest);
        if (s.planCorrection) return finish(s,'blocked',error.message);
        s.planCorrection = {error:error.message,rejected:answer};
        return transition(s,'plan');
      }
    }
    if (!!gaps.size !== !!steps.length || steps.some(p => !p.goals.some(id => gaps.has(id)))) throw Error('Plan actions must address reviewed gaps');
    recordAnswer(s,answer);
    const maintenance = maintainProjectGoals().id;
    s.plan = {...answer, ...(deferredCapture && {acquire:null,
      evidenceFollowUps:[{subject:answer.acquire.source,reason:'Evidence remains unverified',acquire:answer.acquire}]}),plan:answer.plan.filter(p=>!p.goals.includes(maintenance)),
      goalProposals:[...answer.goalProposals,...answer.plan.filter(p=>p.goals.includes(maintenance))]};
    s.answers.push(digest);
    if (s.maintenance && s.plan.goalProposals.length) return transition(s,'goal-decision');
    return s.plan.plan.length ? transition(s,'implementation') : finish(s,s.plan.goalProposals.length ? 'proposed' : 'no-action');
  }
  if (s.stage === 'goal-decision') {
    if ((answer.proposalIndex === null) !== (answer.affectedGoalIds.length === 0)) throw Error('Name affected goal IDs only for an accepted proposal');
    if (answer.proposalIndex !== null && !s.bundleFile) throw Error('Accepting a goal revision requires the goal bundle in the candidate manifest');
    recordAnswer(s,answer);
    s.decision = answer;
    s.answers.push(digest);
    return answer.proposalIndex !== null || s.plan.plan.length ? transition(s,'implementation') : finish(s,'proposed');
  }
  if (s.stage === 'acceptance') {
    const resolved = structuredClone(answer);
    if (resolved.accepted === !!resolved.findings.length) throw Error(resolved.accepted ? 'An accepted candidate has no findings.' : 'A candidate that is not accepted needs at least one finding with evidence.');
    const catalog = artifacts(s.candidateFiles,{},'candidate');
    for (const finding of resolved.findings) {
      const owner = {evidence:finding.evidence};
      resolveCitations(owner,catalog,citation => matchesReviewSnapshot(citation,s.candidateFiles,{},join(s.run,'acceptance')),'Citation does not match the candidate');
      finding.evidence = owner.evidence;
      if (!finding.evidence.length) throw Error('Finding "'+finding.problem+'" needs evidence that matches a file in the candidate.');
    }
    recordAnswer(s,answer);
    s.acceptance = {ran:true,accepted:resolved.accepted,findings:resolved.findings,unverified:resolved.unverified};
    s.rejectedCandidates = (s.rejectedCandidates ?? []).filter(r => r.candidateDigest !== s.candidateDigest);
    s.rejectedCandidates.push({candidateDigest:s.candidateDigest,findings:resolved.findings,unverified:resolved.unverified,cleared:resolved.accepted});
    s.answers.push(digest);
    if (resolved.accepted) {
      s.patch = join(s.run,'candidate.patch');
      return finish(s,s.verification.results.length ? 'implemented' : 'implemented-unverified');
    }
    return repairOrBlock(s,{verification:s.builderResponse.verification,checks:s.verification.directory,changed:true,acceptance:{findings:resolved.findings,unverified:resolved.unverified}},'Acceptance review found problems; repair limit reached');
  }
  const candidate = join(s.run,'candidate');
  const candidateFiles = manifest(candidate);
  const within = (path,dir) => path === dir || path.startsWith(dir+sep);
  for (const file of Object.keys(candidateFiles)) {
    if ((!s.trackedOnly && !s.scope.include.some(dir=>within(file,dir))) || s.scope.exclude.some(dir=>within(file,dir)) ||
        file.split(sep).some(p => ['.git','.mnmx','node_modules'].includes(p))) throw Error('File outside candidate manifest: '+file);
  }
  const submitted = mkdtempSync(join(s.run,'submitted-'));
  cloneTree(candidate,submitted);
  verify(submitted,candidateFiles);
  if (s.bundleFile) {
    const definitions = directory => new Map(new GoalGraph(read(join(directory,s.bundleFile)).map(spec=>goal(spec))).all().map(g=>[g.id,hashOf(g)]));
    const before = definitions(join(s.run,'baseline')), after = definitions(submitted);
    const changed = [...new Set([...before.keys(),...after.keys()])].filter(id=>before.get(id)!==after.get(id)).sort();
    if (!isDeepStrictEqual(changed,[...new Set(s.decision?.affectedGoalIds ?? [])].sort())) throw Error('Candidate goal revisions disagree with the accepted goal decision');
  }
  s.submitted = submitted;
  s.candidateDigest = candidateIdentity(submitted).digest;
  s.builderResponse = answer;
  s.candidateFiles = candidateFiles;
  // The same files that a review rejected stay rejected until a review accepts them.
  const rejected = s.rejectedCandidates?.find(r => r.candidateDigest === s.candidateDigest && !r.cleared);
  if (rejected) s.acceptance = {ran:true,accepted:false,findings:rejected.findings,unverified:rejected.unverified};
  else delete s.acceptance;
  s.verification = await verifyCopy(s,submitted,s.run,false,due(s));
  // A project check that passed once in this run can judge candidates, so a later failure is the candidate's.
  if (s.verification.results.some(row => row.id === 'verification' && row.passed)) s.projectCheckPassed = true;
  const patch = join(s.run,'candidate.patch');
  verify(join(s.run,'baseline'),s.files);
  const changed = patchBetween(s.run,'baseline',basename(submitted),patch);
  s.verdicts ??= [];
  s.verdicts.push({candidateDigest:s.candidateDigest,passed:s.verification.passed,directory:s.verification.directory,stage:s.stage,at:new Date().toISOString()});
  recordAnswer(s,answer);
  s.answers.push(digest);
  s.planChecks = changed && s.verification.passed ? await runPlanCheck(s,submitted) : [];
  const planFailed = s.planChecks.filter(c => c.status === 'failed');
  // An interruption says nothing about the candidate, so it is not repaired and the candidate is kept.
  if (s.verification.results.some(row => interruptedBy(row.error))) return finish(s,'blocked','The check on the candidate was interrupted.');
  if (s.planChecks.some(c => c.status === 'cut-off')) return finish(s,'blocked',cutOffReason(s.planChecks));
  if (changed && answer.verified && s.verification.passed && !planFailed.length && Date.now() < due(s)) {
    if (s.acceptanceReview) {
      rmSync(join(s.run,'acceptance'),{recursive:true,force:true});
      makeView(s,basename(submitted),'acceptance',candidateFiles);
      return transition(s,'acceptance');
    }
    s.patch = patch;
    return finish(s,s.verification.results.length ? 'implemented' : 'implemented-unverified');
  }
  // Only the project's own check is compared with the unchanged project. When a replay case failed, that check may rightly fail there.
  if (!s.projectCheckPassed && s.verification.results.some(row => row.id === 'verification' && !row.passed) && Date.now() < due(s)) {
    const unchanged = await checkBaseline(s);
    if (unchanged?.interrupted) return finish(s,'blocked','The check on the unchanged project was interrupted.');
    if (unchanged && !unchanged.passed) return finish(s,'blocked',unchanged.reason);
  }
  return repairOrBlock(s,{verification:answer.verification,checks:s.verification.directory,changed,...planFailed.length && {planChecks:planFailed}},
    planFailed.length ? 'A plan check failed on the candidate; repair limit reached' : 'Verification failed or no change; repair limit reached');
}

function checkedEnvironment(env) {
  if (!env || typeof env !== 'object' || Array.isArray(env) || Object.entries(env).some(([k,v])=> !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) || typeof v !== 'string' || v.includes('\0'))) throw Error('Expected verifier environment settings as string values');
  return env;
}

export async function recheckSupervised(run, env = {}, scratchEnv = []) {
  run = realpathSync(run);
  const release = lock(run);
  try {
    const s = read(join(run,'state.json'));
    if (['pending','waiting'].includes(s.status) && ['acceptance','repair'].includes(s.stage)) throw Error('This run has an open '+s.stage+' stage, and a recheck would close it. Answer the open stage or continue the run with loop continue.');
    if (s.run !== run || !s.verification?.results?.length || !['blocked','implemented','verified','pending','waiting'].includes(s.status)) throw Error('No completed independent candidate verification for this run');
    const expectedDigest = s.candidateDigest ?? s.verification.candidateDigest;
    if (!expectedDigest) throw Error('This older run lacks a sealed candidate digest; exact recheck unavailable');
    if (!s.submitted) {
      const matches = readdirSync(run).filter(n=>n.startsWith('submitted-')).map(n=>join(run,n)).filter(p=>isDeepStrictEqual(manifest(p),s.verification.files));
      if (matches.length !== 1) throw Error('Cannot uniquely identify the retained candidate');
      s.submitted = matches[0];
    }
    const identity = candidateIdentity(s.submitted);
    if (identity.digest !== expectedDigest || !isDeepStrictEqual(identity.files,s.verification.files)) throw Error('Retained candidate changed since verification');
    verify(join(run,'baseline'),s.files);
    if (scratchEnv.some(k=>!/^[A-Z_][A-Z0-9_]*$/.test(k))) throw Error('Invalid scratch environment variable');
    s.candidateDigest = identity.digest;
    s.verdicts ??= [{candidateDigest:identity.digest,passed:s.verification.passed,directory:s.verification.directory,stage:'original'}];
    const config = {...s,verifierEnv:{...s.verifierEnv,...checkedEnvironment(env)},scratchEnv:[...new Set([...s.scratchEnv,...scratchEnv])]};
    const check = await verifyCopy(config,s.submitted,run,false,Date.now()+s.elapsedMs);
    s.verification = check;
    // The saved result for the unchanged project belongs to the settings it ran under.
    if (!isDeepStrictEqual(s.verifierEnv,config.verifierEnv) || !isDeepStrictEqual(s.scratchEnv,config.scratchEnv)) delete s.baselineCheck;
    s.verifierEnv = config.verifierEnv;
    s.scratchEnv = config.scratchEnv;
    s.verdicts.push({candidateDigest:identity.digest,passed:check.passed,directory:check.directory,stage:'recheck',at:new Date().toISOString()});
    const patch = join(run,'candidate.patch');
    const changed = patchBetween(run,'baseline',basename(s.submitted),patch);
    const rejected = s.rejectedCandidates?.find(r => r.candidateDigest === identity.digest && !r.cleared);
    s.planChecks = [];
    if (rejected) s.acceptance = {ran:true,accepted:false,findings:rejected.findings,unverified:rejected.unverified};
    if (s.acceptanceReview && s.acceptance?.ran && s.acceptance.accepted === false) {
      return finish(s,'blocked','The acceptance review rejected this candidate. Recheck repeats only the checks, not the review, so it cannot clear that rejection.');
    }
    if (changed && check.passed) {
      s.planChecks = await runPlanCheck(s,s.submitted,config,Date.now()+s.elapsedMs);
      const cut = s.planChecks.find(c => c.status === 'cut-off'), failed = s.planChecks.find(c => c.status === 'failed');
      if (cut) return finish(s,'blocked',cutOffReason(s.planChecks));
      if (failed) return finish(s,'blocked','The plan check '+failed.command.join(' ')+' failed on the candidate.');
    }
    if (changed && check.passed && s.builderResponse?.verified) {
      s.patch = patch;
      if (s.acceptanceReview && !s.acceptance) s.acceptance = {ran:false,reason:'No review of the candidate against the goal was run.'};
      return finish(s,'implemented');
    }
    if (check.results.some(row => interruptedBy(row.error))) return finish(s,'blocked','The check on the candidate was interrupted.');
    return finish(s,check.passed ? 'verified' : 'blocked',check.passed ? 'Independent checks passed; implementation readiness or an edit is still missing' : 'Independent verification failed');
  } finally { release(); }
}

function recordStageError(run, error) {
  const state = read(join(run,'state.json'));
  if (state.status !== 'pending') return;
  const temp = join(run,randomUUID()+'.tmp');
  writeFileSync(temp,JSON.stringify({reason:error.message,at:new Date().toISOString()}));
  renameSync(temp,join(run,'stages',state.token+'-error.json'));
}

function checkedUsage(usage) {
  if (!['inputTokens','cachedInputTokens','outputTokens'].every(k=>Number.isSafeInteger(usage?.[k]) && usage[k]>=0) || usage.cachedInputTokens>usage.inputTokens) throw Error('Invalid stage usage');
  return usage;
}

// A driver's answer may carry the stage's token usage; the harness records it and strips it.
function takeUsage(s, {usage, ...answer}) {
  const entry = s.stageUsage?.find(u => u.token === s.token);
  if (usage !== undefined && entry) Object.assign(entry,{tokens:checkedUsage(usage),source:'driver'});
  return answer;
}

// Give the same stage a fresh token and the rejection text; the stage's second rejection fails the run.
function reissue(s, error) {
  Object.assign(s,{token:randomUUID(),status:'ready',nextEligibleAt:null,rejection:error.message,continuingCandidate:s.stage === 'implementation'});
  persist(s);
  return admit(s);
}

// Each invocation is journaled before starting the driver. A restart may reuse a
// successful response, but must never pay for an ambiguous invocation twice. A
// failed attempt stays as evidence and a later continue starts a numbered attempt.
async function continueSupervised(path, driverPath) {
  const run = realpathSync(path);
  const driver = driverPath === undefined ? null : realpathSync(driverPath);
  const release = lock(run);
  try {
    let s = read(join(run,'state.json'));
    if (s.run !== run) throw Error('Run identity mismatch');
    if (['awaiting-capture','awaiting-capture-window'].includes(s.status) && Date.now() >= due(s)) return finish(s,'blocked','Elapsed time limit reached');
    let step = ['ready','waiting','pending'].includes(s.status) ? await admit(s) : handoff(s);
    while (step.status === 'pending') {
      const stages = join(run,'stages');
      const stageFile = join(stages,step.token+'.json');
      const answerFile = join(stages,step.token+'-answer.json');
      const attempts = driverAttempts(stages,step.token);
      const active = attempts.find(runningDriver);
      if (active) throw Error('Stage driver is still running: '+active);
      const recorded = join(stages,step.token+'-response.json');
      const last = attempts.at(-1), exitFile = last && join(last,'exit.json');
      let answer, by = 'session';
      if (existsSync(recorded)) {
        answer = read(recorded);
      } else if (existsSync(answerFile)) {
        answer = read(answerFile);
      } else {
        if (last && !existsSync(exitFile)) throw Error('Previous stage driver left no exit record. Inspect '+last+' and supply an answer for '+step.token);
        const exit = last && read(exitFile);
        if (exit && exit.code === 0 && !exit.error) {
          try { answer = JSON.parse(readFileSync(join(last,'stdout.log'),'utf8')); by = 'driver'; } catch { /* Unreadable output: try again. */ }
        }
        if (!answer && !driver) return {...step,answerFile};
        if (!answer) {
          const timeoutMs = Math.min(s.commandTimeoutMs,due(s)-Date.now());
          if (timeoutMs <= 0) return finish(s,'blocked','Elapsed time limit reached');
          const attempt = join(stages,step.token+'-driver'+(attempts.length ? '-'+(attempts.length+1) : ''));
          mkdirSync(attempt);
          try {
            answer = JSON.parse(await execute([driver,stageFile],{cwd:step.workspace,env:s.environment,dir:attempt,timeoutMs}));
          } catch (error) {
            if (!existsSync(join(attempt,'exit.json'))) save(join(attempt,'exit.json'),{code:null,error:error.message});
            throw error instanceof SyntaxError ? Error('The stage driver did not print one JSON answer. Evidence: '+attempt) : error;
          }
          by = 'driver';
        }
      }
      // The public respond command accepts replays. A stage driver must answer
      // this particular handoff or it could keep replaying an earlier answer.
      if (answer?.requestHash !== step.token) throw Error('Expected the current handoff token at '+stageFile);
      try {
        step = await respond(s,by === 'driver' ? takeUsage(s,answer) : answer,by);
      } catch (error) {
        if (by !== 'driver' || s.rejection) throw error;
        const spent = s.stageUsage?.find(u => u.token === s.token)?.tokens;
        s = read(join(run,'state.json'));
        if (spent) Object.assign(s.stageUsage.find(u => u.token === s.token),{tokens:spent,source:'driver'});
        step = await reissue(s,error);
      }
    }
    return step;
  } catch (error) {
    recordStageError(run,error);
    throw error;
  } finally { release(); }
}

export async function supervisedAction(run, response, usage) {
  run = realpathSync(run);
  const release = lock(run);
  try {
    const s = read(join(run,'state.json'));
    if (s.run !== run) throw Error('Run identity mismatch');
    if (response !== undefined) {
      if (driverAttempts(join(run,'stages'),s.token).some(runningDriver)) throw Error('Stage driver is still running');
      if (usage !== undefined) {
        checkedUsage(usage);
        const entry = s.stageUsage?.find(u=>u.token===response.requestHash);
        if (entry && s.answers.includes(hashOf(response)) && isDeepStrictEqual(entry.tokens,usage)) return await respond(s,response);
        if (!entry || response.requestHash !== s.token || s.answers.includes(hashOf(response))) throw Error('Usage requires the current stage token');
        entry.tokens = usage;
        entry.source = 'caller';
      }
      try { return await respond(s,response); }
      catch (error) { recordStageError(run,error); throw error; }
    }
    return ['ready','waiting','pending'].includes(s.status) ? await admit(s) : handoff(s);
  } finally { release(); }
}

function inspectOutcome(s, binding) {
  const {goal,decisionId,config} = binding;
  const cli = fileURLToPath(new URL('cli.js',import.meta.resolve('@mnmx/engine')));
  return JSON.parse(execFileSync(process.execPath,[cli,'outcome',goal,decisionId,'--config',resolve(dirname(s.path),config)],
    {cwd:s.project,encoding:'utf8',timeout:s.commandTimeoutMs}));
}

function ordinaryReport(run) {
  const result = read(join(run,'result.json'));
  if (!Array.isArray(result.turns)) throw Error('Expected a completed loop or supervised run');
  const rechecks = recheckHistory(run);
  return {run,status:rechecks.findLast(r=>r.turn===result.turns.at(-1)?.turn)?.status ?? result.status,executionStatus:result.status,rechecks,latestVerification:rechecks.at(-1)?.status,turns:result.turns.map(t => {
    const path = t.critique && join(t.critique,'plan','request.json');
    const reviewed = path && existsSync(path) ? read(path).reviews : [];
    return {turn:t.turn,status:rechecks.filter(r=>r.turn===t.turn).at(-1)?.status ?? t.status,executionStatus:t.status,reviewed,receipt:t.receipt,latestVerification:rechecks.filter(r=>r.turn===t.turn).at(-1)?.status,implemented:t.status === 'implemented' ? t.changed : null,
      verifiedInIsolation:t.evidence ?? null,observedLive:[],evidence:t.critique,reportedVerification:t.verification,
      unresolved:[...(t.reason ? [t.reason] : []), ...reviewed.flatMap(r => Object.values(r.criteria ?? {}).flatMap(c=>c.unverified ? [c.unverified] : []))]};
  })};
}

async function seriesReport(runs, withLive) {
  const reports = [];
  for (const run of new Set(runs.map(path=>realpathSync(path)))) {
    if (!existsSync(join(run,'state.json'))) {reports.push(ordinaryReport(run)); continue;}
    const s = read(join(run,'state.json'));
    const report = structuredClone(s.report ?? {run:s.run,status:s.status,unresolved:[s.reason ?? s.stage]});
    const result = withLive && isApplicationBinding(s.outcome) ? inspectOutcome(s,s.outcome) : s.linkedOutcome;
    if (result) {
      report.observedLive = result.events;
      report.application = {decisionId:result.decisionId,status:result.status,terminal:result.terminal};
      if (result.status === 'failed') report.unresolved.push('Application reported failure for '+result.decisionId);
      if (!result.terminal) report.unresolved.push('Application outcome pending for '+result.decisionId);
    }
    reports.push(report);
  }
  const totals = {};
  for (const report of reports) {
    report.retriedBy = reports.filter(r => r.retryOf === report.run).map(r => ({run:r.run,status:r.status}));
    for (const {status} of report.turns ?? [report]) totals[status] = (totals[status] ?? 0) + 1;
  }
  return {totals,runs:reports};
}

// Running the check and evidence commands is opt-in: a check can take minutes, and a suite that calls doctor would call itself.
async function diagnose(path, project, smoke, driver, check) {
  path = existing(path,'settings file');
  const settings = await loadCritique(path);
  const source = existing(project ?? resolve(dirname(path),settings.config.source ?? '.'),'project folder');
  const config = checkedConfig(path,settings,source);
  const root = mkdtempSync(join(tmpdir(),'mnmx-doctor-'));
  try {
    const snapshot = join(root,'source');
    mkdirSync(snapshot);
    let files, revision;
    try { ({files, revision} = snapshotProject(source,snapshot,root,config.scope)); }
    catch (error) {
      const top = ignoringRepository(source);
      if (!top) throw error;
      return {ok:false,checks:{files:false},filesReason:error.message,ignoredBy:top};
    }
    inspectCases(config.replayCases,files);
    const base = dirname(fileURLToPath(import.meta.resolve('@mnmx/engine')));
    const engine = read(join(base,'../package.json'));
    const engineRevision = hashOf(manifest(base));
    const harness = read(fileURLToPath(new URL('../package.json',import.meta.url)));
    const min = harness.dependencies['@mnmx/engine'].slice(1).split('.').map(Number);
    const version = engine.version.split('.').map(Number);
    const [major, minor] = process.versions.node.split('.').map(Number);
    const checks = {node:major>22 || major===22 && minor>=18, engine:version[0]===min[0] && version[1]===min[1] && version[2]>=min[2],
      api:typeof engineApi.explainCriteria === 'function' && typeof engineApi.applicationOutcome === 'function', supervised:true,goals:settings.eligible.length>0};
    const tools = {verification:config.loopCheck,smoke:config.smokeCheck, reservation:config.reserve,
      ...Object.fromEntries(config.replayCases.map(c => ['replay:'+c.id,c.command]))};
    for (const e of config.evidence) tools['evidence:'+e.id] = e.command;
    for (const [role,adapter] of Object.entries(settings.config.agents ?? {})) {
      if (['reviewer','builder'].includes(role)) tools[role] = adapter.type === 'command' ? adapter.command : [adapter.executable ?? adapter.type];
    }
    for (const [role,cmd] of Object.entries(tools)) {
      if (!cmd) continue;
      const [exe] = argv(cmd,{node:process.execPath,workspace:snapshot,scratch:root});
      checks[role] = resolveExecutable(exe,snapshot);
    }
    const missingCheck = checks.verification === false && 'The program '+JSON.stringify(argv(config.loopCheck,{node:process.execPath,workspace:snapshot,scratch:root})[0])+' in "loopCheck" was not found or cannot run. Install it, or correct "loopCheck" in '+path+'.';
    let driverReason;
    if (driver) {
      const dir = mkdtempSync(join(root,'driver-'));
      try { await execute([resolve(driver)],{cwd:source,env:{MNMX_DRIVER_PROBE:'1'},dir,timeoutMs:120000}); checks.driver = true; }
      catch (error) {
        checks.driver = false;
        driverReason = (existsSync(join(dir,'stderr.log')) ? readFileSync(join(dir,'stderr.log'),'utf8').trim().slice(-1600) : '') || error.message;
      }
    }
    const evidence = check && config.evidence.length ? Object.fromEntries((await gatherEvidence(config.evidence,source,join(root,'evidence'),config.verifierEnv)).map(e => [e.id,{ok:e.ok,exitCode:e.exitCode,bytes:e.bytes,...e.error && {error:e.error}}])) : undefined;
    let baselineCheck;
    if (check && config.loopCheck && checks.verification) {
      baselineCheck = await checkBaseline({...config,run:root,deadline:Date.now()+config.elapsedMs},snapshot);
      // Without a result the check has not been shown to work, so doctor must not report it as ready.
      if (!baselineCheck || baselineCheck.interrupted) baselineCheck = {passed:false,reason:'The check '+config.loopCheck.join(' ')+' was interrupted or reached the time limit of a run before it gave a result. Run doctor again, or raise limits.elapsedMs in the profile if the check needs longer.'};
      checks.verification = baselineCheck.passed;
    }
    let smokeResult, smokeCheck;
    if (smoke) {
      const target = settings.eligible.find(g => g.id === settings.config.goal) ?? settings.eligible[0];
      const goals = [{id:target.id,statement:target.statement,acceptance:target.acceptance,critique:target.critique,owner:'role:maintainer',nextReview:{on:'change'}}];
      save(join(root,'goals.json'),goals);
      const spec = join(root,'profile.json');
      save(spec,{version:1,source:'source',bundle:'.',candidate:{include:Object.keys(files)}});
      const file = Object.keys(files)[0];
      let turn = await startSupervised(spec);
      const criteria = Object.fromEntries(Object.keys(target.acceptance).map(id=>[id,{demonstrated:null,unverified:'Smoke only',build:null,evidence:[]}]));
      turn = await supervisedAction(turn.run,{requestHash:turn.token,summary:'Protocol smoke.',assessments:[],gap:null,nextStep:null,readyToPlan:true,
        evidence:[{path:file,sha256:files[file],observation:'Included fixture file'}],...(Object.keys(criteria).length ? {criteria} : {})});
      smokeResult = await supervisedAction(turn.run,{requestHash:turn.token,summary:'Protocol smoke.',plan:[],goalProposals:[],acquire:null});
      checks.smoke = smokeResult.status === 'no-action';
      if (config.smokeCheck) {
        const checked = await verifyCopy({...config,loopCheck:config.smokeCheck,replayCases:[]},join(smokeResult.run,'baseline'),root,false,Date.now()+config.elapsedMs);
        const row = checked.results[0];
        checks.smokeCheck = row.passed;
        smokeCheck = {passed:row.passed,command:config.smokeCheck,
          stdout:existsSync(join(row.directory,'stdout.log')) ? readFileSync(join(row.directory,'stdout.log'),'utf8').slice(-2000) : '',error:row.error};
      }
    }
    const reviews = Math.min(settings.eligible.length,config.goalLimit);
    const goalDecisionStages = Number(settings.eligible.some(g=>g.id === maintainProjectGoals().id && g.state === 'active'));
    const maximumStages = reviews ? reviews + 2 + goalDecisionStages + config.maxRepairs + Number(!!config.claimPlans) + (config.acceptanceReview ? 1+config.maxRepairs : 0) : 0;
    return {stageEstimate:{minimum:reviews ? 2 : 0,maximum:maximumStages,maximumFitsSessionLimit:maximumStages<=config.maxSessions},
      ok:Object.values(checks).every(Boolean),node:process.version,engine:engine.version,engineRevision,harness:harness.version,requiredEngine:harness.dependencies['@mnmx/engine'],
      adapter:'current session',checks,goals:settings.eligible.map(g=>g.id),revision,files,verificationScratch:config.scratchEnv,...evidence && {evidence},limits:{goals:config.goalLimit,
        sessions:config.maxSessions,repairs:config.maxRepairs,elapsedMs:config.elapsedMs},smoke:smokeResult?.status,smokeCheck,...(missingCheck || baselineCheck?.reason) && {verificationReason:missingCheck || baselineCheck.reason},...driverReason && {driverReason}};
  } finally {rmSync(root,{recursive:true,force:true});}
}

function resolveExecutable(exe,cwd) {
  const paths = exe.includes('/') ? [resolve(cwd,exe)] : (process.env.PATH ?? '').split(delimiter).map(p => resolve(p,exe));
  return paths.some(p => {try {accessSync(p,constants.X_OK); return statSync(p).isFile();} catch {return false;}});
}

function finished(s, run) {
  if (s.run !== run || !['implemented','implemented-unverified'].includes(s.status) || !s.submitted) throw Error('Expected a finished run with a submitted candidate');
  const sealed = candidateIdentity(s.submitted);
  if (sealed.digest !== s.candidateDigest) throw Error('Retained candidate changed since verification');
  const {files,modes} = sealed;
  const names = [...new Set([...Object.keys(s.files),...Object.keys(files)])];
  return {files,modes,names:names.filter(f => s.files[f] !== files[f] || s.modes[f] !== modes[f]).sort()};
}

function landed(s, fields) {
  s.landed = {...s.landed,...fields};
  if (s.report) s.report.landed = s.landed;
  if (s.report?.receipt) s.report.receipt.landed = s.landed;
  persist(s);
  if (s.report?.receipt) writeReceipt(s);
  return s.landed;
}

// A missing leaf may be under a file. Inspect each component before copying
// anything, without following links in place of project files or directories.
function checkApplyPaths(project, baseline, candidate) {
  const {names} = candidate;
  const conflicts = new Set(), replaced = new Set();
  // A file the patch removes can become a directory. Its own entry checks
  // the original file on first apply and the directory on a retry.
  for (const f of names) {
    for (let dir = dirname(f); dir !== '.'; dir = dirname(dir)) {
      if (baseline.files[dir] && !candidate.files[dir]) replaced.add(dir);
    }
  }
  let alreadyApplied = true;
  for (const f of names) {
    let path = project, digest, mode, blocked;
    for (const part of f.split(sep)) {
      path = join(path,part);
      const entry = lstatSync(path,{throwIfNoEntry:false});
      if (!entry) break;
      const name = relative(project,path);
      if (entry.isDirectory() && name !== f) continue;
      if (entry.isFile() && name === f) {
        digest = hash(readFileSync(path));
        mode = entry.mode & 0o777;
      } else if (!replaced.has(name) || !(entry.isFile() || entry.isDirectory())) blocked = name;
      break;
    }
    const matches = snapshot => !blocked && digest === snapshot.files[f] && mode === snapshot.modes[f];
    if (!matches(candidate)) alreadyApplied = false;
    if (!matches(baseline)) conflicts.add(blocked ?? f);
  }
  return {alreadyApplied,differing:[...conflicts].sort()};
}

// Copy a finished run's submitted files into the live project, but only over the baseline versions.
function applyRun(path, to) {
  const run = realpathSync(path), release = lock(run);
  try {
    const s = read(join(run,'state.json'));
    const candidate = finished(s,run);
    const {files,modes,names} = candidate;
    const project = realpathSync(to ?? s.project);
    const {alreadyApplied,differing} = checkApplyPaths(project,s,candidate);
    if (alreadyApplied) return {ok:true,run,project,alreadyApplied,files:names,landed:s.landed};
    if (differing.length) return {ok:false,run,project,reason:'These project files differ from the run baseline. Nothing was changed.',differing};
    for (const f of names) {
      const target = join(project,f);
      if (files[f] === undefined) { rmSync(target,{force:true}); continue; }
      if (s.files[f] !== files[f]) {
        mkdirSync(dirname(target),{recursive:true});
        copyFileSync(join(s.submitted,f),target);
      }
      chmodSync(target,modes[f]);
    }
    return {ok:true,run,project,applied:{added:names.filter(f => s.files[f] === undefined),modified:names.filter(f => s.files[f] !== undefined && files[f] !== undefined),deleted:names.filter(f => files[f] === undefined)},
      landed:landed(s,{at:new Date().toISOString(),files:names,project})};
  } finally {release();}
}

// Git records file content and the owner executable bit, not other Unix permissions.
function landRun(path, commit) {
  const run = realpathSync(path), release = lock(run);
  try {
    if (!/^[0-9a-f]{7,64}$/i.test(commit)) throw Error('Expected a commit SHA');
    const s = read(join(run,'state.json'));
    const {files,modes,names} = finished(s,run);
    const git = (...a) => execFileSync('git',['-C',s.project,...a],{stdio:['ignore','pipe','ignore'],maxBuffer:1<<30});
    const full = String(git('rev-parse','--verify',commit+'^{commit}')).trim();
    const amended = names.filter(f => {
      const entry = String(git('--literal-pathspecs','ls-tree','-z',full,'--',f));
      if (files[f] === undefined) return entry !== '' && !entry.startsWith('040000 tree ');
      const mode = modes[f] & 0o100 ? '100755' : '100644';
      return !entry.startsWith(mode+' blob ') || hash(git('show',full+':./'+f)) !== files[f];
    });
    return {ok:true,run,commit:full,matches:!amended.length,amended,landed:landed(s,{commit:full,matches:!amended.length,amended})};
  } finally {release();}
}

// Delete the bulky copies of old finished runs. Evidence, the baseline and the submitted candidate stay.
function pruneRuns(project, days) {
  if (!Number.isFinite(days) || days < 0) throw Error('Invalid --keep-days');
  const root = join(realpathSync(project),'.mnmx','supervised');
  const dirs = dir => readdirSync(dir,{withFileTypes:true}).filter(e => e.isDirectory()).map(e => e.name);
  const size = p => lstatSync(p).isDirectory() ? readdirSync(p).reduce((n,name) => n+size(join(p,name)),0) : lstatSync(p).size;
  const bulky = run => dirs(run).flatMap(name => /^(inspection|acceptance|candidate|scratch|premature-.*|early-.*)$/.test(name) ? [join(run,name)]
    : /-check-/.test(name) ? dirs(join(run,name)).flatMap(id => ['workspace','scratch'].map(x => join(run,name,id,x))).filter(existsSync) : []);
  const pruned = [];
  for (const name of existsSync(root) ? readdirSync(root) : []) {
    const run = join(root,name), file = join(run,'state.json');
    if (!name.startsWith('run-') || !existsSync(file) || existsSync(join(run,'.lock'))) continue;
    if (!['implemented','implemented-unverified','blocked','no-action','proposed','verified'].includes(read(file).status) || statSync(file).mtimeMs > Date.now()-days*864e5) continue;
    const paths = bulky(run), freedBytes = paths.reduce((n,p) => n+size(p),0);
    for (const p of paths) rmSync(p,{recursive:true,force:true});
    if (paths.length) pruned.push({run,freedBytes});
  }
  return {ok:true,root,keepDays:days,runs:pruned.length,freedBytes:pruned.reduce((n,r) => n+r.freedBytes,0),pruned,note:'Sizes are apparent file sizes; space shared by copy-on-write clones may free less.'};
}

// A blank answer for the open stage: every required field present, none yet filled in.
function answerTemplate(path) {
  const run = realpathSync(path), s = read(join(run,'state.json'));
  if (s.run !== run || s.status !== 'pending') throw Error('No open stage for this run');
  const schema = responseSchema(s), lines = [];
  const blank = f => f.const !== undefined ? f.const : f.type === 'object' ? Object.fromEntries(Object.entries(f.properties).map(([k,v]) => [k,blank(v)]))
    : f.type === 'array' ? [] : f.type === 'boolean' ? false : f.type === 'string' ? '' : null;
  const walk = (f, at) => {
    for (const [key,field] of Object.entries(f.properties ?? f.items?.properties ?? {})) {
      const objects = (field.anyOf ?? []).filter(form => form.properties);
      const name = at ? at+'.'+key : key, kind = objects.length ? [...new Set(field.anyOf.flatMap(form => [form.type].flat().filter(Boolean)))].join(' or ') : [field.type].flat().filter(Boolean).join(' or ') || 'one of several forms';
      lines.push(name+': '+(field.description ?? kind+(field.enum ? ' ('+field.enum.join(', ')+')' : '')+(field.minItems ? ', at least '+field.minItems : '')));
      for (const form of objects) walk(form, name);
      walk(field.type === 'array' ? field.items : field, name);
    }
  };
  walk(schema,'');
  console.error('Fill in every field for the '+s.stage+' stage. This template does not validate until you do.\n'+lines.join('\n'));
  return blank(schema);
}

// Validate before opening a profile, creating a run or touching a candidate.
// A familiar option on a different command can otherwise look like a check
// that succeeded or a destination the caller actually chose.
const optionActions = {
  supervised:['start'], key:['start'], goal:['start'], retry:['start'],
  project:['start','doctor','next-goal','prune'],
  check:['doctor'], smoke:['doctor'], run:['doctor'], driver:['continue','doctor'],
  from:['respond','request-data','supply-data'], usage:['respond'], file:['supply-data'],
  config:['link-outcome'], live:['series'], to:['apply'], commit:['land'], 'keep-days':['prune'],
};
const loopOptions = Object.fromEntries(Object.keys(optionActions).map(name =>
  [name, {type:['supervised','check','smoke','live'].includes(name) ? 'boolean' : 'string'}]));

export async function supervisedCommand([action,...args]) {
  const {positionals,values} = parseArgs({args,allowPositionals:true,options:loopOptions});
  const [path] = positionals;
  for (const [name,value] of Object.entries(values)) {
    const actions = optionActions[name];
    if (!actions.includes(action)) {
      if (name === 'check') throw Error('--check requires loop doctor. Run npx --no-install mnmx-harness loop doctor PROFILE --check to test the unchanged project.');
      const commands = actions.map(a => 'loop '+a).join(' or ');
      throw Error('--'+name+' requires '+commands+'. Remove it from loop '+action+'.');
    }
    if (typeof value === 'string' && !value.trim()) throw Error('Provide a value for --'+name+'.');
  }
  if (values.run !== undefined) {
    if (positionals.length || Object.keys(values).length !== 1) throw Error('Use loop doctor --run RUN on its own to inspect a saved run.');
    return diagnoseRun(values.run);
  }
  if (values.key !== undefined && !values.supervised) throw Error('--key requires loop start --supervised.');
  if (action === 'prune' && !positionals.length) return pruneRuns(values.project ?? process.cwd(),Number(values['keep-days'] ?? 7));
  if (action === 'continue' && positionals.length === 1) return continueSupervised(path,values.driver);
  if (action === 'series' && path) return seriesReport(positionals,values.live);
  if (action === 'link-outcome' && positionals.length === 3 && values.config) {
    const run = realpathSync(path), release = lock(run);
    try {
      const s = read(join(run,'state.json'));
      if (s.run !== run) throw Error('Run identity mismatch');
      const binding = {goal:positionals[1],decisionId:positionals[2],config:realpathSync(values.config)};
      if (isApplicationBinding(s.outcome) && (s.outcome.goal !== binding.goal || s.outcome.decisionId !== binding.decisionId)) throw Error('Run already linked to another decision');
      const result = inspectOutcome(s,binding);
      Object.assign(s,{outcome:binding,linkedOutcome:result});
      persist(s);
      return result;
    } finally {release();}
  }
  if (['start','doctor','next-goal'].includes(action) && !positionals.length) {
    const project = existing(values.project ?? process.cwd(),'project folder');
    const profile = ['review.json','mnmx/loop.json','critique.config.mjs','critique.json','scripts/critique.config.mjs','mnmx-harness.json']
      .map(name=>join(project,name)).find(existsSync);
    if (!profile) throw Error('Supply the profile path to loop '+action);
    if (action === 'next-goal') return nextGoals(profile,project);
    if (action === 'doctor') return diagnose(profile,project,values.smoke,values.driver,values.check);
    if (values.supervised) return startSupervised(profile,{...values,project});
  }
  if (positionals.length !== 1) throw Error('Expected one profile or run directory');
  if (action === 'doctor') return diagnose(path,values.project,values.smoke,values.driver,values.check);
  if (action === 'next-goal') return nextGoals(path,values.project);
  if (action === 'apply') return applyRun(path,values.to);
  if (action === 'land') return landRun(path,values.commit ?? (() => {throw Error('Expected loop land RUN --commit SHA');})());
  if (action === 'template') return answerTemplate(path);
  if (action === 'start' && values.supervised) return startSupervised(path,values);
  if (action === 'apply-early') {
    const run = realpathSync(path), release = lock(run);
    try {
      const s = read(join(run,'state.json'));
      if (s.run !== run || s.stage !== 'implementation' || s.status !== 'pending' || !s.earlyEdits || Date.now() >= due(s)) throw Error('Expected an open implementation with retained edits');
      const candidate = join(run,'candidate');
      verify(candidate,s.files);
      const options = {cwd:candidate,env:{...process.env,GIT_CEILING_DIRECTORIES:run}};
      execFileSync('git',['apply','--check','-p2',s.earlyEdits],options);
      execFileSync('git',['apply','-p2',s.earlyEdits],options);
      return handoff(s);
    } finally {release();}
  }
  if (['request-data','supply-data'].includes(action) && values.from) {
    const run = realpathSync(path), release = lock(run);
    try {
      const payload = read(values.from);
      if (action === 'request-data' && !existsSync(join(run,'state.json'))) return recoverCaptureWindow(run,payload);
      if (action === 'supply-data' && !existsSync(join(run,'state.json')) && values.file) {
        const pending = read(join(run,'capture-request.json'));
        const state = {run,captureRequest:pending.request};
        receiveCapture(state,payload,values.file);
        const capture = {...Object.values(state.captures)[0],scope:pending.scope,goals:pending.goals};
        const file = join(run,'capture-delivery.json');
        if (!existsSync(file)) save(file,capture);
        else if (!isDeepStrictEqual(read(file),capture)) throw Error('Conflicting capture delivery');
        return capture;
      }
      const s = read(join(run,'state.json'));
      if (s.run !== run) throw Error('Run identity mismatch');
      if (action === 'request-data') {
        if (s.status === 'awaiting-capture' && s.captureRequest.corrects) {
          const {id,stage,corrects,...capture} = s.captureRequest;
          if (!isDeepStrictEqual(capture,correctedWindow(capture,corrects,payload))) throw Error('Conflicting capture window correction');
          return handoff(s);
        }
        if (s.status === 'awaiting-capture-window') {
          if (Date.now() >= due(s)) return finish(s,'blocked','Elapsed time limit reached');
          requestCapture(s,correctedWindow(s.captureWindow,s.token,payload));
          s.captureRequest.corrects = s.token;
          delete s.captureWindow;
        } else {
          if (s.status !== 'pending' || payload.token !== s.token) throw Error('Capture request requires the current stage token');
          requestCapture(s,payload);
        }
        persist(s);
        return handoff(s);
      }
      const prior = s.captures?.['capture:'+payload.requestId];
      if (prior && values.file) {
        const retry = {run,captureRequest:prior.request};
        receiveCapture(retry,payload,values.file);
        if (!isDeepStrictEqual(retry.captures[prior.id],prior)) throw Error('Conflicting capture delivery');
        return handoff(s);
      }
      if (s.status !== 'awaiting-capture' || !values.file) throw Error('Expected a pending capture request and --file');
      receiveCapture(s,payload,values.file);
      s.continuingCandidate = s.stage === 'implementation';
      return await transition(s,s.stage);
    } finally {release();}
  }
  if (action === 'next') return supervisedAction(path);
  if (action === 'respond' && values.from) return supervisedAction(path,read(values.from),values.usage && read(values.usage));
  throw Error('Expected loop start PROFILE --supervised, next-goal [PROFILE], next RUN, or respond RUN --from FILE');
}
