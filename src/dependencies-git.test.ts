import { it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Engine, GitStore, goal, type Goal, type DependencyReadiness } from "./index.ts";
import { actors } from "./testing/fixture.ts";

it("Git persists dependency rejection, completion reload, claim and landing across engine restarts [submit#dependencies] [records#dependencies]", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mnmx-dependencies-"));
  const git = (...args: string[]) => execFileSync("git", args, {
    cwd: dir, encoding: "utf8", env: { ...process.env,
      GIT_AUTHOR_NAME: "test", GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "test", GIT_COMMITTER_EMAIL: "test@example.com" },
  }).trim();
  try {
    git("init", "-q", "-b", "main");
    git("commit", "-q", "--allow-empty", "-m", "foundation");
    const base = git("rev-parse", "HEAD");
    git("checkout", "-q", "-b", "pipes");
    await writeFile(join(dir, "pipes.txt"), "installed\n");
    git("add", "pipes.txt");
    git("commit", "-q", "-m", "install pipes");
    const change = git("rev-parse", "HEAD");
    const who = actors();
    const define = goal.with({ owner: "op:ana", nextReview: { on: "review" } });
    const definitions = (state: "active" | "finished"): Goal[] => [
      define({ id: "frame", statement: "Framing complete", state }),
      define({ id: "plumbing", statement: "Plumbing complete", workspace: "main", dependsOn: ["frame"] }),
    ];
    const store = new GitStore(dir);
    const open = (goals: Goal[]) => new Engine({ goals, store, signer: who.engine, trust: who.keys });
    const engine = open(definitions("active"));
    const request = { goal: "plumbing", requestId: "pipes-before-frame", base, change, actor: who.ana, why: "install pipes" };
    const rejected = await engine.submit(request);
    assert.equal(rejected.kind, "reject");
    assert.equal(await store.head("main"), base);
    assert.deepEqual(await store.claimed("plumbing"), []);
    engine.reload(definitions("finished"));
    const readiness: DependencyReadiness = (await engine.read("plumbing")).dependencies;
    assert.equal(readiness.satisfied, true);
    const claim = await engine.claim({ goal: "plumbing", scope: "pipes", actor: who.ana,
      estimate: "one day", expects: "water flows", why: "install pipes" });
    assert.ok(claim.held);
    assert.deepEqual(claim.record.dependencies, [{ goal: "frame", state: "finished" }]);
    const landed = await engine.submit({ ...request, requestId: "pipes-after-frame", scope: "pipes" });
    assert.equal(landed.kind, "land");
    if (landed.kind !== "land") assert.fail("expected land");
    assert.equal(await store.head("main"), landed.head);
    assert.equal(git("show", "main:pipes.txt"), "installed");
    assert.deepEqual(await store.claimed("plumbing"), []);
    const reopened = open(definitions("active"));
    assert.deepEqual(await reopened.submit(request), { ...rejected, replayed: true }, "replay retains the original rejection");
    assert.deepEqual(await reopened.submit({ ...request, requestId: "pipes-after-frame", scope: "pipes" }), { ...landed, replayed: true });
    const records = await reopened.records("plumbing");
    assert.deepEqual(records.map((r) => r.kind), ["reject", "claim", "land"]);
    assert.deepEqual(records.map((r) => r.dependencies), [
      [{ goal: "frame", state: "active" }], [{ goal: "frame", state: "finished" }], [{ goal: "frame", state: "finished" }],
    ]);
    assert.equal((await reopened.read("plumbing")).dependencies.satisfied, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
