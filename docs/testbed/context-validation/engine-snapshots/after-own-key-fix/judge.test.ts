import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { agent, goal } from "./goal.ts";
import { agreement, judgeIdentity } from "./judge.ts";
import { chain, COVERAGE, evidence, rig } from "./testing/fixture.ts";

const review = { nextReview: { on: "release" } };

describe("reusable judges", () => {
  /** Two goals sharing one judge, each with criteria of its own. */
  const shared = () => {
    const goals = chain();
    const reviewer = goals[0]!.judge!;
    goals.push(goal({
      id: "tests.readable", statement: "Tests explain the behavior.", owner: "op:ana",
      judge: reviewer,
      criteria: { prompt: "./criteria/readability.md", scale: { 1: "Opaque", 2: "Clear" } },
      ...review,
    }));
    const r = rig(goals);
    const identity = judgeIdentity(reviewer, "abc");
    const request = { subject: r.base, actor: r.who.judgeRunner, onBehalfOf: "op:ana", judge: identity, why: "Evidence and remaining gaps" };
    return { ...r, reviewer, identity, request };
  };

  it("defines a judge once, for any number of goals that each own their criteria [judges#definition]", () => {
    const { engine, reviewer } = shared();
    assert.deepEqual(reviewer, { kind: "agent", id: "test-reviewer", model: "judge-model-2026-10", prompt: "./judges/review.md" });
    assert.deepEqual(engine.graph.get("tests.readable").judge, engine.graph.get("tests.trustworthy").judge);
    assert.notDeepEqual(engine.graph.get("tests.readable").criteria, engine.graph.get("tests.trustworthy").criteria);
    for (const id of ["", "reviewer@rev", "op:ana"]) assert.throws(() => agent({ id, model: "m", prompt: "p" }), /judge needs an id/);
    assert.throws(() => agent({ id: "reviewer", model: " ", prompt: "p" }), /needs a model and prompt/);
  });

  it("records a score on the goal's own scale for an exact head, with its rationale [judges#evaluation]", async () => {
    const { engine, request } = shared();
    const record = await engine.judge({ ...request, goal: "tests.readable", requestId: "read", score: 1 });
    assert.equal(record.judgment!.subject, request.subject);
    assert.equal(record.judgment!.score, 1);
    assert.equal(record.why, request.why);
    await assert.rejects(engine.judge({ ...request, goal: "tests.readable", requestId: "wrong-scale", score: 5 }), /not on the scale 1, 2/);
    assert.equal((await engine.records("tests.readable")).length, 1, "a refused score records nothing");
  });

  it("keeps scores and calibration apart per goal when a judge is shared [judges#scoped]", async () => {
    const { engine, who, base, identity, request } = shared();
    await engine.judge({ ...request, goal: "tests.trustworthy", requestId: "trust", score: 5 });
    await engine.judge({ ...request, goal: "tests.readable", requestId: "read", score: 1 });
    await engine.judge({ goal: "tests.trustworthy", requestId: "op-trust", subject: base, actor: who.ana, score: 1, why: "Disagree" });
    await engine.judge({ goal: "tests.readable", requestId: "op-read", subject: base, actor: who.ana, score: 1, why: "Agree" });
    assert.deepEqual((await engine.series("tests.readable", "judgment", { judge: identity })).map((p) => p.value), [1]);
    assert.deepEqual((await engine.series("tests.trustworthy", "judgment", { judge: identity })).map((p) => p.value), [5]);
    assert.deepEqual(agreement(await engine.records("tests.readable"), identity, 0).withJudge, 1);
    assert.deepEqual(agreement(await engine.records("tests.trustworthy"), identity, 0).withJudge, 0);
  });

  it("reads a workspace-less goal's own judgments with the records of the workspaces it governs [series#workspace-less]", async () => {
    const { engine, who, store, base, identity, request } = shared();
    const change = { files: { "src/a.ts": "export const a = 1;\n" } };
    const candidate = await store.candidate("checkout", base, base, change);
    await engine.submit({ requestId: "land", goal: "checkout", base, change, actor: who.ana, why: "a", inputs: evidence(who.runner, candidate, 91) });
    assert.deepEqual((await engine.series("ts-style", COVERAGE.from)).map((p) => p.value), [91], "ts-style has no workspace; its bound was measured on checkout's");
    await engine.judge({ ...request, subject: candidate, goal: "tests.trustworthy", requestId: "trust", score: 5 });
    assert.deepEqual((await engine.series("tests.trustworthy", "judgment", { judge: identity })).map((p) => p.value), [5], "its own judgments stay in view");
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

  it("names a judge by its id and definition revision [judges#identity]", () => {
    const reviewer = agent({ id: "reviewer", model: "pinned-model", prompt: "./review.md" });
    assert.equal(judgeIdentity(reviewer, "abc"), "reviewer@abc");
    assert.notEqual(judgeIdentity(reviewer, "abc"), judgeIdentity(reviewer, "def"));
    assert.throws(() => judgeIdentity(reviewer, ""), /definition revision/);
    assert.throws(() => judgeIdentity(reviewer, "a@b"), /definition revision/);
  });

  it("pairs a judge with its criteria, in types and at runtime [goal.unit#typed-facets]", () => {
    const reviewer = agent({ id: "reviewer", model: "pinned-model", prompt: "./review.md" });
    const spec = { id: "quality", statement: "Quality matters.", owner: "op:ana", ...review };
    // @ts-expect-error a judge comes with criteria
    assert.throws(() => goal({ ...spec, judge: reviewer }), /needs criteria/);
    // @ts-expect-error criteria come with a judge
    assert.throws(() => goal({ ...spec, criteria: { prompt: "rubric.md", scale: { 1: "Good" } } }), /criteria need a judge/);
    for (const scale of [{}, { Infinity: "Good" }, { 1: "" }]) {
      assert.throws(() => goal({ ...spec, judge: reviewer, criteria: { prompt: "rubric.md", scale } }));
    }
  });
});
