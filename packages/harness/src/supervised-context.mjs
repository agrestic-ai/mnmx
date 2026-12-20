import {existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {argv, execute} from './process.mjs';
import {hash, read, save} from './storage.mjs';

const finished = ['implemented','implemented-unverified','blocked','no-action','proposed','verified'];
const trim = t => { t = String(t).replace(/\s+/g,' ').trim(); return t.length > 300 ? t.slice(0,299)+'…' : t; };

// What one finished run left open for each goal it reviewed.
function openItems(s, goalId) {
  const done = ['implemented','implemented-unverified'].includes(s.status), accepted = s.decision?.proposalIndex;
  const action = accepted != null ? s.plan?.goalProposals?.[accepted] : s.plan?.plan?.[0];
  const mine = a => a?.goals?.includes(goalId);
  const actions = [...(s.plan?.goalProposals ?? []).filter((_,i) => !done || i !== accepted),...(s.plan?.plan ?? []).slice(done && accepted == null ? 1 : 0)];
  return [...Object.values(s.reviews.find(r => r.goalId === goalId)?.criteria ?? {}).flatMap(c => c.unverified ? [c.unverified] : []),
    ...(!action || mine(action) ? [...s.acceptance?.unverified ?? [],...s.reason ? [s.reason] : []] : []),
    ...actions.filter(mine).map(a => a.action)].map(trim);
}

// Each goal's most recent finished supervised run in this project, read from state files only. Unreadable runs are skipped.
export function goalHistory(project) {
  const root = join(project,'.mnmx','supervised'), history = new Map();
  for (const name of existsSync(root) ? readdirSync(root).filter(n => n.startsWith('run-')) : []) {
    try {
      const file = join(root,name,'state.json'), s = read(file);
      if (!finished.includes(s.status) || !Array.isArray(s.reviews)) continue;
      const at = s.startedAt ?? statSync(file).mtime.toISOString();
      if (!Number.isFinite(Date.parse(at))) continue;
      for (const {goalId} of s.reviews) {
        if (history.has(goalId) && Date.parse(history.get(goalId).lastReviewedAt) >= Date.parse(at)) continue;
        history.set(goalId,{lastReviewedAt:at,lastStatus:s.status,lastRun:join(root,name),open:[...new Set(openItems(s,goalId))].slice(0,12)});
      }
    } catch { /* An older or malformed run has no history. */ }
  }
  return history;
}

// A named or profile goal first; then never reviewed, longest since review, most open items, file order.
export function rankGoals(eligible, history, first, firstReason) {
  const rows = eligible.map((g,order) => {
    const h = history.get(g.id);
    return {goal:g.id,lastReviewedAt:h?.lastReviewedAt ?? null,lastStatus:h?.lastStatus ?? null,openItems:h?.open.length ?? 0,order};
  });
  const time = r => r.lastReviewedAt === null ? -Infinity : Date.parse(r.lastReviewedAt);
  rows.sort((a,b) => (b.goal === first) - (a.goal === first) || time(a) - time(b) || b.openItems - a.openItems || a.order - b.order);
  return rows.map(({order,...r}) => ({...r,reason:r.goal === first ? firstReason : r.lastReviewedAt === null ? 'Never reviewed in a finished supervised run' : 'Last reviewed '+r.lastReviewedAt+' with '+r.openItems+' open items'}));
}

// Run each evidence command in the live project and keep its output and a header. A failure is recorded, not thrown.
export async function gatherEvidence(specs, cwd, dir, env) {
  mkdirSync(dir,{recursive:true});
  const results = [];
  for (const {id,command,maxBytes,timeoutMs} of specs) {
    const logs = join(dir,id+'-process');
    mkdirSync(logs);
    const startedAt = new Date().toISOString();
    let error;
    try { await execute(argv(command,{node:process.execPath}),{cwd,env,dir:logs,timeoutMs}); } catch (e) { error = e.message.slice(0,500); }
    const raw = existsSync(join(logs,'stdout.log')) ? readFileSync(join(logs,'stdout.log')) : Buffer.alloc(0), bytes = raw.subarray(0,maxBytes);
    const exitFile = join(logs,'exit.json'), path = join(dir,id+'.txt');
    writeFileSync(path,bytes);
    const header = {id,command,exitCode:existsSync(exitFile) ? read(exitFile).code : null,startedAt,bytes:bytes.length,...raw.length > maxBytes && {truncated:true,totalBytes:raw.length},...error && {error}};
    save(join(dir,id+'.json'),header);
    results.push({...header,path,header:join(dir,id+'.json'),sha256:hash(bytes),ok:!error && header.exitCode === 0});
  }
  return results;
}
