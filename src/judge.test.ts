import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { agent, goal } from "./goal.ts";
import { agreement, judgeIdentity } from "./judge.ts";
import { chain, rig } from "./testing/fixture.ts";

const review = { nextReview: { on: "release" } };

describe("reusable judges", () => {
  it("evaluates the same project against each goal's own criteria without mixing calibration [judges#definition judges#evaluation judges#scoped series#workspace-less]", async () => {
    const goals = chain();
    const reviewer = goals[0]!.judge!;
    goals.push(goal({
      id: "tests.readable", statement: "Tests explain the behavior.", owner: "op:ana",
      judge: reviewer,
      criteria: { prompt: "./criteria/readability.md", scale: { 1: "Opaque", 2: "Clear" } },
      ...review,
    }));
    const { engine, who, base } = rig(goals);
    const identity = judgeIdentity(reviewer, "abc");
    assert.equal(identity, "test-reviewer@abc");
    assert.equal(engine.graph.get("tests.readable").judge, engine.graph.get("tests.trustworthy").judge);
    const request = { subject: base, actor: who.judgeRunner, onBehalfOf: "op:ana", judge: identity, why: "Evidence and remaining gaps" };
    await engine.judge({ ...request, goal: "tests.trustworthy", requestId: "trust", score: 5 });
    await engine.judge({ ...request, goal: "tests.readable", requestId: "read", score: 1 });
    await assert.rejects(engine.judge({ ...request, goal: "tests.readable", requestId: "wrong-scale", score: 5 }), /not on the scale/);
    await engine.judge({ goal: "tests.trustworthy", requestId: "op-trust", subject: base, actor: who.ana, score: 5, why: "Agreed" });
    await engine.judge({ goal: "tests.readable", requestId: "op-read", subject: base, actor: who.ana, score: 1, why: "Agreed" });
    const records = [...await engine.records("tests.trustworthy"), ...await engine.records("tests.readable")];
    assert.deepEqual(agreement(records, identity, 0), { judge: identity, n: 2, withJudge: 1, amongOperators: null });
    assert.deepEqual((await engine.series("tests.readable", "judgment", { judge: identity })).map(p => p.value), [1]);
    assert.equal(records[0]!.judgment!.subject, base);
    assert.equal(records[0]!.why, request.why);
  });

  it("rejects another judge's identity, absent revisions, and nonfinite scores [judges#identity]", async () => {
    const { engine, who, base } = rig();
    const request = { goal: "tests.trustworthy", requestId: "bad", subject: base, actor: who.judgeRunner, onBehalfOf: "op:ana", score: 5, why: "Review" };
    for (const identity of ["other@abc", "test-reviewer@", "test-reviewer@abc@def", "op:ana"]) {
      await assert.rejects(engine.judge({ ...request, judge: identity }), /must name the goal's judge/);
    }
    await assert.rejects(engine.judge(request), /names its judge identity/);
    await assert.rejects(engine.judge({ ...request, judge: "test-reviewer@abc", score: NaN }), /not on the scale/);
    assert.deepEqual(await engine.records(request.goal), []);
  });

  it("requires independently identifiable judges and goal-owned criteria [judges#definition judges#identity goal.unit#typed-facets]", () => {
    const reviewer = agent({ id: "reviewer", model: "pinned-model", prompt: "./review.md" });
    const spec = { id: "quality", statement: "Quality matters.", owner: "op:ana", ...review };
    // @ts-expect-error a judge comes with criteria
    assert.throws(() => goal({ ...spec, judge: reviewer }), /needs criteria/);
    // @ts-expect-error criteria come with a judge
    assert.throws(() => goal({ ...spec, criteria: { prompt: "rubric.md", scale: { 1: "Good" } } }), /criteria need a judge/);
    for (const scale of [{}, { Infinity: "Good" }, { 1: "" }]) {
      assert.throws(() => goal({ ...spec, judge: reviewer, criteria: { prompt: "rubric.md", scale } }));
    }
    for (const id of ["", "reviewer@rev", "op:ana"]) {
      assert.throws(() => agent({ id, model: "m", prompt: "p" }), /judge needs an id/);
    }
    assert.throws(() => judgeIdentity(reviewer, ""), /definition revision/);
    assert.notEqual(judgeIdentity(reviewer, "abc"), judgeIdentity(reviewer, "def"));
  });
});
