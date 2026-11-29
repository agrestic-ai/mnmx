import {mkdirSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {reviewScope} from './critique-project.mjs';
import {read, save} from './storage.mjs';

export function profileOptions(config, eligible) {
  const {dailyAttemptLimit, measurements = [], trackFindings = false, findingDecisions = {}} = config;
  if (dailyAttemptLimit !== undefined && (!Number.isSafeInteger(dailyAttemptLimit) || dailyAttemptLimit < 1)) {
    throw Error('dailyAttemptLimit must be a positive integer');
  }
  if (!Array.isArray(measurements)) throw Error('Expected a measurements array');
  for (const spec of measurements) {
    if (!eligible.some(g => g.id === spec?.goal) || !Number.isFinite(spec?.maxAgeHours) || spec.maxAgeHours <= 0) {
      throw Error('A measurement needs an eligible goal, a project-relative path and positive maxAgeHours');
    }
    reviewScope({include:[spec.path]});
  }
  if (typeof trackFindings !== 'boolean' || !findingDecisions || typeof findingDecisions !== 'object' || Array.isArray(findingDecisions)) {
    throw Error('Expected boolean trackFindings and an object of findingDecisions');
  }
  for (const [id, decision] of Object.entries(findingDecisions)) {
    if (!trackFindings || !/^finding-[1-9]\d*$/.test(id) || !['accepted','deferred','rejected'].includes(decision?.status) ||
        typeof decision.reason !== 'string' || !decision.reason.trim()) throw Error('Invalid finding decision for ' + id);
  }
  return {dailyAttemptLimit, measurements, trackFindings, findingDecisions};
}

// Called with the history lock held. A failed or interrupted dispatch still consumes its slot.
export function reserveDailyAttempt(root, limit, run) {
  const day = new Date().toISOString().slice(0, 10);
  const dir = join(root, 'attempts', day);
  mkdirSync(dir, {recursive:true});
  const used = readdirSync(dir).filter(name => /^\d+\.json$/.test(name)).length;
  const nextEligibleAt = used + 1 >= limit ? new Date(Date.parse(day + 'T00:00:00Z') + 86400000).toISOString() : null;
  if (used >= limit) return {status:'skipped', reason:'daily-attempt-limit', day, used, limit,nextEligibleAt};
  save(join(dir, (used + 1) + '.json'), {run, at:new Date().toISOString()});
  return {status:'reserved',nextEligibleAt};
}

export function measureSnapshot(spec, session) {
  const {path, maxAgeHours} = spec;
  const base = {path, maxAgeHours, checkedAt:session.checkedAt};
  if (!Object.hasOwn(session.files, path)) return {...base, status:'missing'};
  let sample;
  try { sample = read(join(session.workspace, path)); }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  const {observedAt, numerator, denominator} = sample ?? {};
  const time = typeof observedAt === 'string' ? Date.parse(observedAt) : NaN;
  if (typeof observedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(observedAt) ||
      !Number.isFinite(time) || new Date(time).toISOString() !== (observedAt.includes('.') ? observedAt : observedAt.slice(0, -1) + '.000Z') ||
      time > Date.parse(base.checkedAt) || !Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) ||
      numerator < 0 || denominator < numerator) return {...base, status:'invalid'};
  const status = Date.parse(base.checkedAt) - time > maxAgeHours * 3600000 ? 'stale' : 'current';
  return {...base, status, observedAt, numerator, denominator};
}

export function previousFindings(history, goal, decisions) {
  const latest = new Map();
  for (const r of history) {
    if (r.goalId === goal && r.findingId && r.gap) latest.set(r.findingId, {
      id:r.findingId, gap:r.gap, evidence:r.evidence, revision:r.revision, decision:decisions[r.findingId] ?? null,
    });
  }
  return [...latest.values()];
}
