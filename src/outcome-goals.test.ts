import assert from "node:assert/strict";
import test from "node:test";
import {goal} from "./goal.ts";
import {boundedUnattendedProgress, ordinaryEndToEndOutcome, representativeCoverage, visualLegibilityInUse} from "./stdlib.ts";

test("outcome recipes hydrate as advisory critique goals with stable criterion references", () => {
  const common = {id:"station.board", anchor:"Central", person:"passenger", entry:"ticket kiosk", surface:"ticket", observation:"destination printed"};
  const specs = [
    visualLegibilityInUse({...common, viewing:"playing size", compositing:"continuous ground"}),
    ordinaryEndToEndOutcome({...common, initial:"empty basket", budget:"two minutes"}),
    representativeCoverage({...common, population:"open stations", reference:"timetable", slices:"line", unknowns:"closures"}),
    boundedUnattendedProgress({...common, schedule:"scheduled job 7", unit:"one update", limits:"two wakes", terminal:"current sign", failureScope:"one station"}),
  ];
  const owned = goal.with({owner:"role:operator", nextReview:{on:"release"}});
  const entries = specs.map(spec => {
    const adopted = owned(spec);
    assert.match(adopted.critique!, /Central/);
    assert.match(adopted.critique!, /neglected case/);
    assert.equal(adopted.hold, undefined);
    return Object.keys(adopted.acceptance);
  });
  assert.deepEqual(entries,[["recognition","compositing"],["entry","delivery"],["population","distribution"],["initiation","continuation","terminal","isolation"]]);
  assert.throws(()=>ordinaryEndToEndOutcome({...common, initial:"  ", budget:"one invocation"}),/initial/);
});
