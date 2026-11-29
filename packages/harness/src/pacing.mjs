import {AsyncLocalStorage} from 'node:async_hooks';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {argv,execute} from './process.mjs';
import {save} from './storage.mjs';
import {abortRequested} from './run-control.mjs';

const active = new AsyncLocalStorage();

export function paced(limits, work) {
  if (!limits || active.getStore()) return work();
  for (const [key,value] of Object.entries(limits)) {
    if (key === 'reserve') argv(value,{});
    else if (!['sessions','goals','elapsedMs'].includes(key) || !Number.isSafeInteger(value) || value < (key==='elapsedMs'?1:0)) throw Error('Invalid loop limit '+key);
  }
  const started = Date.now();
  return active.run({limits,sessions:0,goals:0,started,deadline:started+(limits.elapsedMs ?? 3600000)},work);
}

export async function reservation(command, request, parent, cwd, timeoutMs) {
  const dir = mkdtempSync(join(parent,'reservation-'));
  const file = join(dir,'request.json');
  save(file,request);
  const result = JSON.parse(await execute(argv(command,{request:file,node:process.execPath}),{cwd,dir,timeoutMs}));
  if (typeof result?.allowed !== 'boolean' || (!result.allowed && !Number.isFinite(Date.parse(result.nextEligibleAt)))) {
    throw Error('Reservation must report allowed and a nextEligibleAt when denied');
  }
  save(join(dir,'decision.json'),result);
  return result;
}

export function workload() {
  const state = active.getStore();
  if (!state) return {};
  return {workload:{sessions:state.sessions,goals:state.goals,elapsedMs:Date.now()-state.started}};
}

export function remainingTime(timeoutMs) {
  const state = active.getStore();
  if (!state) return timeoutMs;
  const remaining = state.deadline - Date.now();
  if (remaining <= 0) throw Error('Loop elapsed time limit reached');
  return Math.min(remaining,timeoutMs);
}

export async function admitAgent(request,dir,cwd,timeoutMs) {
  const state = active.getStore();
  if (!state) return timeoutMs;
  const {limits} = state;
  // Reserve in memory before awaiting an application hook so concurrent workers share the cap.
  if (state.sessions >= (limits.sessions ?? Infinity)) throw Error('Loop model session limit reached before '+request.kind);
  if (request.kind === 'critique-review' && state.goals >= (limits.goals ?? Infinity)) throw Error('Loop goal investigation limit reached');
  state.sessions++;
  if (request.kind === 'critique-review') state.goals++;
  try {
    if (limits.reserve) {
      while (true) {
        const result = await reservation(limits.reserve,{stage:request.kind,token:request.requestHash,workspace:cwd,deadline:state.deadline},dir,cwd,remainingTime(timeoutMs));
        if (result.allowed) break;
        const next = Date.parse(result.nextEligibleAt);
        if (next >= state.deadline) throw Error('Next eligibility '+result.nextEligibleAt+' exceeds loop deadline');
        const until = Math.max(Date.now()+100,next);
        while (Date.now()<until) {
          if (abortRequested()) throw Error('Run aborted while waiting for reservation');
          await new Promise(done=>setTimeout(done,Math.min(500,until-Date.now())));
        }
      }
    }
    return remainingTime(timeoutMs);
  } catch (error) {
    state.sessions--;
    if (request.kind === 'critique-review') state.goals--;
    throw error;
  }
}
