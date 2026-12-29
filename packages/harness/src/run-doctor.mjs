// Inspect saved evidence only. Calling loop next can admit a stage or close an
// expired run, so it is an operator action rather than a diagnostic read.
import {existsSync, readdirSync, realpathSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {hostname} from 'node:os';
import {captureWindowPlan,planDirectory} from './capture-recovery.mjs';
import {interruptedBy} from './candidate.mjs';
import {alive, read} from './storage.mjs';

function optional(path) {
  return existsSync(path) ? read(path) : null;
}

export function runningDriver(attempt) {
  if (existsSync(join(attempt,'exit.json'))) return null;
  const child = optional(join(attempt,'process.json'));
  return child && (child.host !== hostname() || alive(child.pid)) ? child : null;
}

// A stage's driver attempts, oldest first: TOKEN-driver, TOKEN-driver-2, ...
export function driverAttempts(stages, token) {
  if (!existsSync(stages)) return [];
  const own = new RegExp('^'+token+'-driver(?:-(\\d+))?$');
  return readdirSync(stages).map(name => [own.exec(name),name]).filter(([m]) => m)
    .sort(([a],[b]) => (a[1] ?? 1)-(b[1] ?? 1)).map(([,name]) => join(stages,name));
}

// A saved check on the unchanged project that was interrupted, or that the run's own time limit stopped, gave no result.
// Runs saved by v0.2.0 recorded both as a failure; the saved exit time shows whether the run's deadline stopped it.
function noResult(s) {
  const reason = s.baselineCheck.reason ?? '';
  if (/\(exit (interrupted|aborted)\)/.test(reason)) return true;
  // v0.2.0 also saved a check that the deadline kept from starting. Its folder has no exit.json.
  const unstarted = /\(exit unknown\)[^]*Evidence: (.+)$/.exec(reason)?.[1];
  if (unstarted && !existsSync(join(unstarted,'exit.json')) && optional(join(unstarted,'..','result.json'))?.results?.[0]?.error === 'Elapsed time limit reached') return true;
  const evidence = /\(exit timeout\)[^]*Evidence: (.+)$/.exec(reason)?.[1];
  const finished = evidence && optional(join(evidence,'exit.json'))?.finished;
  return Boolean(finished) && s.deadline != null && Date.parse(finished) >= s.deadline;
}

function supervised(run, s, receipt) {
  if (s.run !== run) throw Error('Run identity mismatch');
  const stages = join(run,'stages');
  const lastAccepted = s.stageUsage?.findLast(entry => existsSync(join(stages,entry.token+'-response.json')));
  const result = {run,kind:'supervised',status:s.status,stage:s.stage,reason:s.reason ?? null,
    lastAcceptedStage:lastAccepted?.stage ?? null, scheduleKey:s.scheduleKey ?? null,
    deadline:s.deadline == null ? null : new Date(s.deadline).toISOString(),remainingSessions:Math.max(0,s.maxSessions-s.sessions),
    nextEligibleAt:s.nextEligibleAt ?? null, candidate:s.submitted ?? (existsSync(join(run,'candidate')) ? join(run,'candidate') : null),
    independentTest:receipt?.independentTest ?? 'unknown', checks:receipt?.checks ?? [], receipt:receipt ? join(run,'receipt.json') : null};
  if (['ready','pending','waiting','awaiting-capture','awaiting-capture-window'].includes(s.status) && s.deadline != null && Date.now() >= s.deadline) {
    return {...result,reason:'Elapsed time limit reached',owner:'scheduler',action:'Record expiry and use a linked retry when eligible.',args:['loop','continue',run]};
  }
  if (s.status === 'pending') {
    const attempts = driverAttempts(stages,s.token), driver = attempts.at(-1);
    const exit = driver && optional(join(driver,'exit.json'));
    const request = join(stages,s.token+'.json');
    const child = attempts.map(runningDriver).find(Boolean);
    if (child) return {...result,owner:'stage driver',activeOwner:child,driverEvidence:attempts.find(runningDriver),action:'Wait for the current stage driver to exit.'};
    const failure = optional(join(stages,s.token+'-error.json'));
    return {...result,owner:'stage driver',reason:failure?.reason ?? result.reason,token:s.token,request,workspace:join(run,['implementation','repair'].includes(s.stage)?'candidate':s.stage==='acceptance'?'acceptance':'inspection'),
      driverExit:exit?.code ?? null, driverEvidence:driver ?? null, driverAttempts:attempts.length,
      answerFile:join(stages,s.token+'-answer.json'),
      action:'Answer the issued handoff in its workspace and continue the same run.',args:['loop','continue',run]};
  }
  if (s.status === 'awaiting-capture-window') return windowAdvice(result,run,s.token,s.captureWindow);
  if (s.status === 'awaiting-capture') return captureAdvice(result,s.captureRequest,run);
  if (s.status === 'waiting' || s.status === 'ready') {
    return {...result,owner:'scheduler',action:'Continue this run at eligibility.',args:['loop','continue',run]};
  }
  if (s.status === 'blocked') {
    const rejected = s.acceptance?.ran && s.acceptance.accepted === false;
    const retry = ['loop','start',s.path,'--supervised','--project',s.project,...(s.goals?.[0] ? ['--goal',s.goals[0].id] : []),'--retry',run];
    // A recheck finishes only a confirmed change, and candidate.patch is empty when Git sees no change.
    const patch = join(run,'candidate.patch');
    const changed = existsSync(patch) ? statSync(patch).size > 0 : !isDeepStrictEqual(s.files,s.verification?.files);
    const canFinish = changed && s.builderResponse?.verified === true;
    const why = (changed ? 'the builder did not confirm the change' : 'the candidate changed nothing')+', so a recheck would not finish the run. Link a retry within the original limits.';
    const linked = {action:'Link a retry within the original limits.',args:retry};
    const recheck = ['recheck',run];
    const envRecheck = {action:'Recheck with changed settings.',args:['recheck',run,'--env','<env-file>']};
    if (!rejected && s.verification?.passed && s.planChecks?.some(c => ['failed','cut-off'].includes(c.status))) {
      // v0.2.0 saved an interrupted plan check as failed.
      const stoppedAfter = c => c.after?.interrupted || ['interrupted','aborted'].includes(c.after?.exit);
      const failed = s.planChecks.some(c => c.status === 'failed' && !stoppedAfter(c));
      const canRecheck = s.verification.results?.length > 0;
      const interrupted = s.planChecks.some(c => stoppedAfter(c) || c.before?.interrupted);
      const what = failed ? 'The plan check failed on the candidate' : interrupted ? 'The plan check was interrupted, so it gave no result' : 'The plan check was stopped by the time limit';
      if (!canFinish) return {...result,owner:'scheduler',action:what+', but '+why,args:retry};
      const noReview = s.acceptanceReview && !s.acceptance?.ran ? ' The run then finishes without an acceptance review.' : '';
      if (!failed) return canRecheck
        ? {...result,owner:'scheduler',action:what+'. '+(interrupted ? 'A recheck runs it again.' : 'A recheck gets the full time again and often finishes.')+noReview,args:recheck,alternatives:[linked]}
        : {...result,owner:'scheduler',action:what+'. This profile has no check of its own to rerun, so link a retry within the original limits.',args:retry};
      return canRecheck
        ? {...result,owner:'scheduler',action:'The plan check failed on the candidate. Link a retry within the original limits, or recheck with different settings.',args:retry,alternatives:[envRecheck]}
        : {...result,owner:'scheduler',action:'The plan check failed on the candidate. This profile has no check of its own to rerun, so link a retry within the original limits.',args:retry};
    }
    if (s.candidateDigest && s.verification?.passed && s.verification.results?.length && !rejected) {
      if (canFinish) return {...result,owner:'project verifier',action:s.acceptanceReview
        ? 'The checks passed and the run stopped before the acceptance review. A recheck finishes it without a review.'
        : 'The checks passed and the run stopped before it was finished. A recheck finishes it.',args:recheck};
      return {...result,owner:'scheduler',action:'The checks passed, but '+why,args:retry};
    }
    if (s.candidateDigest && s.verification?.results?.length && !rejected) {
      // The profile is to blame only when the project's own check gave a real failure on the candidate too.
      const own = s.verification.results.find(row => row.id === 'verification');
      const ownFailed = own && !own.passed && !interruptedBy(own.error) && own.error !== 'Elapsed time limit reached';
      const stopped = s.verification.results.some(row => interruptedBy(row.error)) || s.reason === 'The check on the unchanged project was interrupted.' || s.reason != null && s.reason === s.baselineCheck?.reason && /\(exit (interrupted|aborted)\)/.test(s.reason);
      const what = stopped ? 'A check was interrupted, so it gave no result.' : 'Inspect the failed checks';
      const noReview = s.acceptanceReview && !s.acceptance?.ran ? ' If the checks pass, the run finishes without an acceptance review.' : '';
      if (ownFailed && s.baselineCheck?.passed === false && !noResult(s)) return {...result,owner:'project operator',action:'The project check also fails on the unchanged project. Correct the check in the profile and link a retry; a recheck repeats the saved command.',args:retry,...canFinish && {alternatives:[envRecheck]}};
      if (!canFinish) return {...result,owner:'scheduler',action:what+(stopped ? ' ' : '. ')+'Also '+why,args:retry};
      return {...result,owner:'project verifier',action:what+(stopped ? ' A recheck runs the checks again.' : ' before rechecking the sealed candidate.')+noReview,args:recheck,alternatives:[linked]};
    }
    if (rejected) return {...result,owner:'scheduler',findings:s.acceptance.findings.map(f => f.problem),action:'The acceptance review rejected the candidate; recheck would repeat only the checks. Read the findings and link a retry within the original limits.',
      args:['loop','start',s.path,'--supervised','--project',s.project,...(s.goals?.[0] ? ['--goal',s.goals[0].id] : []),'--retry',run]};
    return {...result,owner:'scheduler',action:'Inspect the blocking reason and link a retry within the original limits.',
      args:['loop','start',s.path,'--supervised','--project',s.project,...(s.goals?.[0] ? ['--goal',s.goals[0].id] : []),'--retry',run]};
  }
  return {...result,owner:null,action:s.report?'Read the terminal receipt.':'Inspect the retained state.'};
}

function windowAdvice(result, run, token, proposedCapture) {
  return {...result,owner:'evidence coordinator',proposedCapture,
    action:'Confirm the acquisition window from the source. Supply its calendar bounds for this saved plan.',
    correction:{token,start:'<ISO date or zoned timestamp>',end:'<ISO date or zoned timestamp>'},
    args:['loop','request-data',run,'--from','<window.json>']};
}

function captureAdvice(result, request, reviewRun) {
  return {...result,owner:'evidence coordinator',captureRequest:request,
    action:request.allowance === 0 ? 'Supply a retained artifact and a receipt recording zero external requests.' : 'Supply the requested artifact and its usage receipt.',
    args:['loop','supply-data',reviewRun,'--from','<receipt.json>','--file','<capture>']};
}

export function diagnoseRun(path) {
  const run = realpathSync(path);
  const state = optional(join(run,'state.json'));
  const receipt = optional(join(run,'receipt.json'));
  if (state) {
    const diagnosis = supervised(run,state,receipt);
    const lock = optional(join(run,'.lock','owner.json'));
    if (lock && (lock.host !== hostname() || alive(lock.pid))) {
      const {alternatives, ...own} = diagnosis;
      return {...own,activeOwner:{host:lock.host,pid:lock.pid},action:'Wait for the current run owner before continuing.',args:null};
    }
    return diagnosis;
  }
  const report = optional(join(run,'result.json'));
  const turn = report?.turns?.at(-1);
  const reviewRun = turn?.critique ?? run;
  const pending = optional(join(reviewRun,'capture-request.json'));
  const request = pending?.request ?? turn?.captureRequest;
  if (!report && !receipt && !request) {
    const owner = optional(join(run,'owner.json')) ?? optional(join(run,'.lock','owner.json'));
    if (!owner) throw Error('No saved MNMX run state or receipt at '+run);
    const status = owner.host !== hostname() ? 'unknown' : alive(owner.pid) ? 'running' : 'interrupted';
    return {run,status,owner,action:'Check the recorded process before retrying.'};
  }
  const review = !report && (optional(join(run,'review.json')) ?? optional(join(run,'plan.json')));
  const verdict = receipt?.rechecks?.findLast(entry => entry.turn === turn?.turn);
  const result = {run,kind:report?'loop':'review',status:verdict?.status ?? report?.status ?? receipt?.status ?? 'reviewed',
    nextEligibleAt:review?.nextEligibleAt ?? null,candidate:turn?.receipt?.candidate ?? null, ...(verdict && {originalStatus:report.status}),
    stage:turn?.status ?? receipt?.usage?.stages?.at(-1)?.stage ?? null,reason:turn?.reason ?? receipt?.reason ?? null,
    receipt:receipt ? join(run,'receipt.json') : null, independentTest:turn?.receipt?.independentTest ?? receipt?.independentTest ?? 'unknown'};
  if (pending?.corrects) Object.assign(result,{originalStatus:result.status,originalReason:result.reason,
    status:'awaiting-capture',reason:null,evidence:join(planDirectory(reviewRun),'response.json')});
  if (request && !existsSync(join(reviewRun,'capture-delivery.json'))) return captureAdvice(result,request,reviewRun);
  if (request) return {...result,status:'capture-supplied',owner:'scheduler',action:'Use the delivered capture on the next eligible review.',delivery:join(reviewRun,'capture-delivery.json')};
  const correction = ['blocked','awaiting-capture-window'].includes(result.status) && captureWindowPlan(reviewRun);
  if (correction) return {...windowAdvice(result,reviewRun,correction.token,correction.acquire),evidence:correction.evidence};
  const response = join(planDirectory(reviewRun),'response.json');
  if (result.status === 'blocked' && result.reason?.includes('positive request allowance') && optional(response)?.acquire?.allowance === 0) {
    return {...result,owner:'harness',evidence:response,action:'Use a revision with zero-request captures and stage the retained evidence for the next eligible run.'};
  }
  if (verdict?.status === 'verified') return {...result,owner:null,independentTest:'passed',action:'Read the appended verification receipt.'};
  if (turn?.receipt?.candidateDigest && turn.status==='blocked') return {...result,owner:'project verifier',action:'Inspect the saved check output and recheck the sealed candidate.',args:['recheck',run,'--turn',String(turn.turn)]};
  return {...result,owner:result.status==='blocked'?'project operator':null,action:result.reason ?? 'Inspect the saved run receipt.'};
}
