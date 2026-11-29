import {existsSync, mkdirSync, mkdtempSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {alive,read,save} from './storage.mjs';
import {hostname} from 'node:os';

function inventory(project) {
  const registry = read(join(project,'mnmx','jobs.json'));
  if (!Array.isArray(registry.jobs)) throw Error('Expected jobs in mnmx/jobs.json');
  const ids = new Set();
  const rows = registry.jobs.map(job=>{
    if (typeof job?.id !== 'string' || !/^[\w-]+$/.test(job.id) || ids.has(job.id) || typeof job.profile !== 'string' ||
        !/^[a-zA-Z0-9][\w-]*$/.test(job.profile) || (job.intervalMs !== undefined && (!Number.isSafeInteger(job.intervalMs) || job.intervalMs<1))) throw Error('Invalid or duplicate registered job');
    ids.add(job.id);
    const dir = join(project,'.mnmx','job-invocations',job.id);
    const events = existsSync(dir) ? readdirSync(dir).filter(n=>existsSync(join(dir,n,'start.json'))).map(n=>{
      const path = join(dir,n);
      return {...read(join(path,'start.json')),...(existsSync(join(path,'finish.json')) ? read(join(path,'finish.json')) : {})};
    }).sort((a,b)=>a.started.localeCompare(b.started)) : [];
    const last = events.at(-1);
    const completed = events.findLast(e=>e.finished);
    const cadence = last && job.intervalMs ? Date.parse(last.started)+job.intervalMs : 0;
    const next = Math.max(cadence,Date.parse(last?.nextEligibleAt) || 0);
    return {id:job.id,profile:job.profile,intervalMs:job.intervalMs,lastInvocation:last?.started ?? null,
      invokedProfile:last?.profile ?? null,lastVerdict:completed?.verdict ?? null,lastVerdictAt:completed?.finished ?? null,run:last?.run ?? null,
      status:last ? last.finished ? 'invoked' : last.host===hostname() && !alive(last.pid) ? 'interrupted' : 'started' : 'never-observed',
      nextEligibleAt:next ? new Date(next).toISOString() : null};
  });
  return rows;
}

export async function jobsCommand(args, project = process.cwd()) {
  const rows = inventory(project);
  if (!args.length) return {jobs:rows};
  const job = rows.find(r=>r.id===args[1]);
  if (args.length!==2 || args[0]!=='run' || !job) throw Error('Expected jobs or jobs run REGISTERED_ID');
  const {reviewProfile} = await import('./critique.mjs');
  return reviewProfile(job.profile,project,job.id);
}

export async function observeJob(project,id,profile,work) {
  const job = inventory(project).find(j=>j.id===id);
  if (!job || job.profile!==profile) throw Error('Registered job and invoked profile disagree');
  const dir = join(project,'.mnmx','job-invocations',job.id);
  mkdirSync(dir,{recursive:true});
  const invocation = mkdtempSync(join(dir,'run-'));
  save(join(invocation,'start.json'),{started:new Date().toISOString(),profile:job.profile,host:hostname(),pid:process.pid});
  try {
    const result = await work();
    const verdict = result.status ?? result.synthesis ?? (result.plan?.length ? 'planned' : result.goalProposals?.length ? 'proposed' : 'no-action');
    const nextEligibleAt = result.nextEligibleAt;
    save(join(invocation,'finish.json'),{finished:new Date().toISOString(),verdict,run:result.run,nextEligibleAt});
    return result;
  } catch (error) {
    save(join(invocation,'finish.json'),{finished:new Date().toISOString(),verdict:'failed',reason:error.message});
    throw error;
  }
}
