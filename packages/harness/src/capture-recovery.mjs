// A blocked autonomous critique has no supervised state. Bind a correction
// to its saved plan and append the same handoff a successful planner creates.
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {hashOf} from '@mnmx/engine';
import {responseContract,synthesis,validate,validateCapture} from './critique-contracts.mjs';
import {requestCapture} from './review-evidence.mjs';
import {hash,read,save} from './storage.mjs';

export function planDirectory(run) {
  const retry = join(run,'plan-correction');
  return existsSync(retry) ? retry : join(run,'plan');
}

export function captureWindowPlan(run) {
  const receiptFile = join(run,'receipt.json');
  const evidence = join(planDirectory(run),'response.json');
  const requestFile = join(planDirectory(run),'request.json');
  if (![receiptFile,evidence,requestFile].every(existsSync)) return null;
  const receipt = read(receiptFile);
  if (receipt.status !== 'awaiting-capture-window' && !(receipt.status === 'blocked' && (
    /^A capture request needs one source, ordered dates and /.test(receipt.reason) ||
    /^Invalid (response\.acquire\b|capture request\.(start|end)\b)/.test(receipt.reason)
  ))) return null;

  const {requestHash,...plan} = read(requestFile);
  const saved = read(evidence);
  // Command planners can omit goalProposals. Mirror the normalization in ask().
  const response = {goalProposals:[],...saved};
  if (plan.kind !== 'critique-plan' || hash(JSON.stringify(plan)) !== requestHash ||
      response?.requestHash !== requestHash || !plan.reviews?.length ||
      response.plan?.length !== 0 || response.goalProposals?.length !== 0) return null;
  const goals = plan.reviews.map(r => r.goalId);
  const scope = plan.reviews[0].scope;
  if (!scope || plan.reviews.some(r => r.revision !== plan.revision || !isDeepStrictEqual(r.scope,scope))) return null;

  const acquire = response.acquire;
  if (!acquire || typeof acquire !== 'object') return null;
  // Historical responses put event descriptions in the two date fields.
  // Only the window may be repaired here. Leave all other errors to the planner.
  const schema = responseContract(requestHash,synthesis(goals,true,true));
  try {
    if (Object.hasOwn(acquire,'windowNeeded')) {
      validate(schema,response);
    } else {
      const {start,end,...sourceAndAllowance} = acquire;
      if (typeof start !== 'string' || typeof end !== 'string') return null;
      validate(schema,{...response,acquire:{...sourceAndAllowance,windowNeeded:start + ' through ' + end}});
      if (!invalidWindow(acquire)) return null;
    }
  } catch { return null; }
  return {token:requestHash,acquire,goals,scope:hashOf(scope),evidence};
}

function invalidWindow(acquire) {
  try { validateCapture(acquire); return false; }
  catch { return true; }
}

export function correctedWindow(proposal, planToken, correction) {
  const {token,start,end,...extra} = correction;
  if (token !== planToken || Object.keys(extra).length) throw Error('Supply only the saved plan token and confirmed start and end dates');
  return {source:proposal.source,allowance:proposal.allowance,start,end};
}

export function recoverCaptureWindow(run, correction) {
  const plan = captureWindowPlan(run);
  if (!plan) throw Error('Expected a critique plan that needs calendar bounds');
  const capture = correctedWindow(plan.acquire,plan.token,correction);
  const file = join(run,'capture-request.json');
  if (existsSync(file)) {
    const pending = read(file);
    const {id,stage,...previous} = pending.request;
    if (pending.corrects !== plan.token || !isDeepStrictEqual(previous,capture)) throw Error('Conflicting capture window correction');
    return pending;
  }
  const state = {stage:'plan'};
  requestCapture(state,capture);
  const pending = {request:state.captureRequest,goals:plan.goals,scope:plan.scope,corrects:plan.token};
  save(file,pending);
  return pending;
}
