import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {delegationEvidence} from '../src/delegation-evidence.mjs';

test('Codex worker counts use attributable lifecycle events, including repeated completions',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mnmx-rollout-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const started='2026-11-18T01:30:00Z',id='12345678-1234-1234-1234-123456789abc';
 const opts={adapter:{type:'codex',model:'manager'},builder:{type:'codex',model:'worker'},delegated:true,native:true,dir,sessionsDir:dir,sessions:[id]};
 writeFileSync(join(dir,'invocation.json'),JSON.stringify({started}));
 assert.equal((await delegationEvidence(opts)).workerCount,null);
 assert.equal((await delegationEvidence({...opts,delegated:false})).status,'disabled');
 const day=join(dir,'2026','11','17');mkdirSync(day,{recursive:true});
 const event=(thread_id,kind)=>({type:'event_msg',payload:{type:'item_completed',thread_id,item:{type:'SubAgentActivity',kind,agent_thread_id:'child',model:kind==='started'?'worker':null}}});
 const rows=[{type:'session_meta',payload:{id}},{type:'turn_context',payload:{model:'manager'}},event('other','started'),...['started','completed','interacted','completed'].map(k=>event(id,k))];
 writeFileSync(join(day,'rollout-test-'+id+'.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n'));
 const evidence=await delegationEvidence(opts);
 assert.equal(evidence.status,'observed');
 assert.equal(evidence.workerCount,1);
 assert.equal(evidence.trace.model,'manager');
 assert.deepEqual(evidence.trace.events.map(e=>e.event),['started','completed','interacted','completed']);
 assert.equal(evidence.trace.events[0].model,'worker');
});
