import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applicationOutcome, explainCriteria, goal, recordHash} from './index.ts';
import {rig} from './testing/fixture.ts';

test('job routing in preview matches the signed decision and application completion stays explicit',async () => {
  const g = goal({id:'catalog',statement:'Catalog faithfully',owner:'op:ana',workspace:'checkout',nextReview:{on:'batch'},
    acceptance:{reference:'Find the object',survey:'Survey houses',sources:'Record sources'},
    applicability:{reference:{kind:'reference'},survey:{kind:'survey'}}});
  const job = {kind:'reference'};
  const {engine,who,base} = rig([g]);
  const request = {goal:g.id,requestId:'job-3798',base,change:{files:{row:'new'}},actor:who.ana,why:'Dispatch',job};
  const preview = await engine.check(request);
  assert.deepEqual(preview.criteria,explainCriteria(g,job));
  const result = await engine.submit(request);
  const record = (await engine.records(g.id))[0]!;
  assert.deepEqual(record.criteria,['catalog#reference','catalog#sources']);
  const provider = {id:'3798',status:'provider-completed',at:'2026-11-28T20:00:00Z'};
  const pending = applicationOutcome(record,[provider]);
  assert.equal(pending.terminal,false);
  assert.equal(pending.decisionId,recordHash(result.records[0]!));
  const live = applicationOutcome(record,[{id:'ingestion',status:'ingested',at:'2026-11-28T20:00:01Z',measurements:{entries:6},terminal:true},provider]);
  assert.equal(live.terminal,true);
  assert.equal(live.events.at(-1)?.measurements?.entries,6);
  assert.throws(()=>applicationOutcome(record,[provider,provider]),/duplicate/);
});
