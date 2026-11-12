import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

const clone = value => JSON.parse(JSON.stringify(value));
export function openQueue({ file, maxAttempts = 3, retryDelay = 10, leaseMs = 50 }) {
  const records = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const flush = () => { fs.writeFileSync(file, JSON.stringify(records)); };
  const view = r => ({ id:r.id, payload:clone(r.payload), priority:r.priority, status:r.status, attempts:r.attempts, availableAt:r.availableAt, result:clone(r.result) });
  const find = id => records.find(r => r.id === id);
  const failure = (r, now) => { r.token = null; r.leaseUntil = null; if (r.attempts >= maxAttempts) r.status = 'dead'; else { r.status = 'pending'; r.availableAt = now + retryDelay; } };
  return {
    enqueue({id,payload,priority=0}, now=0) { if (find(id)) return false; records.push({id,payload:clone(payload),priority,status:'pending',attempts:0,availableAt:now,result:null,token:null,leaseUntil:null}); flush(); return true; },
    claim(now) { let changed = false; for (const r of records) if (r.status === 'running' && r.leaseUntil <= now) { failure(r,now); changed = true; }
      let selected = null; for (const r of records) if (r.status === 'pending' && r.availableAt <= now && (!selected || r.priority > selected.priority)) selected = r;
      if (!selected) { if (changed) flush(); return null; }
      selected.status = 'running'; selected.attempts++; selected.token = randomUUID(); selected.leaseUntil = now + leaseMs; flush(); return {id:selected.id,payload:clone(selected.payload),attempt:selected.attempts,token:selected.token}; },
    ack(id,token,result) { const r=find(id); if (!r || r.status !== 'running' || r.token !== token) return false; r.status='done'; r.result=clone(result); r.token=null; r.leaseUntil=null; flush(); return true; },
    fail(id,token,now) { const r=find(id); if (!r || r.status !== 'running' || r.token !== token) return false; failure(r,now); flush(); return true; },
    cancel(id) { const r=find(id); if (!r || r.status !== 'pending') return false; r.status='cancelled'; flush(); return true; },
    inspect(id) { const r=find(id); return r ? view(r) : null; },
    list() { return records.map(view); },
    stats() { const counts={pending:0,running:0,done:0,dead:0,cancelled:0}; for (const r of records) counts[r.status]++; return counts; },
    checkpoint() { flush(); }
  };
}
