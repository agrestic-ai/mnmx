import {test} from "node:test";
import assert from "node:assert/strict";
import {outcomeHistory} from "./index.ts";

test("separate outcome levels by cohort, version and unit, even across delayed reads [signals#observations]", () => {
  const series = {project:"library", goal:"read", measure:"returns", version:1, unit:"members", cohort:"fall"};
  const a = {...series, id:"a", at:"2026-11-30T00:00:00Z", value:1, eligible:3, subject:"first", evidence:"audit"};
  const b = {...a, id:"b", at:"2026-12-08T00:00:00Z", value:3};
  const read = (rows: Parameters<typeof outcomeHistory>[1]) => outcomeHistory(series,rows,b.at);
  const report = read([b,a,a,{...a,cohort:"spring"},{...a,version:2},{...a,unit:"hours"},
    {...a,project:"club"},{...a,id:"later",at:"2026-12-09T00:00:00Z"}]);
  assert.deepEqual(report.windows.map(w=>[w.samples,w.change]), [[1,null],[2,2]]);
  assert.equal(report.latest?.subject, "first");
  assert.equal(read([a,{...b,value:null}]).windows[1]?.change,null);
  assert.equal(read([a,{...b,eligible:4}]).windows[1]?.change,null);
  assert.equal(read([a,{...b,value:1}]).windows[1]?.change,0);
  assert.throws(()=>read([a,{...a,value:0}]),/Conflicting/);
  assert.throws(()=>read([{...a,at:"2026-11-03"}]),/zoned/);
  assert.throws(()=>read([{...a,evidence:""}]),/Invalid/);
});
