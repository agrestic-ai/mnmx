import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GitStore } from "./git.ts";
import { Contention, MergeConflict } from "./store.ts";
import { Engine } from "../engine.ts";
import { sign, type Unsigned } from "../record.ts";
import { actors, chain, evidence } from "../testing/fixture.ts";
import type { Landed } from "../submit.ts";

let dir: string;
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: dir, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();

async function commit(branch: string, file: string, content: string, message: string): Promise<string> {
  git("checkout", "-q", branch);
  git("reset", "-q", "--hard", branch); // the store moves refs without touching this working tree
  await writeFile(join(dir, file), content);
  git("add", file);
  git("commit", "-q", "-m", message);
  return git("rev-parse", "HEAD");
}

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "agrestic-"));
  git("init", "-q", "-b", "main");
  await writeFile(join(dir, "index.ts"), "export const v = 1;\n");
  git("add", "index.ts");
  git("commit", "-q", "-m", "init");
});
after(() => rm(dir, { recursive: true, force: true }));

describe("GitStore", () => {
  it("keeps records as a chain of commits with compare-and-swap appends", async () => {
    const store = new GitStore(dir);
    const { ana, engine } = actors();
    assert.equal(await store.recordHead("g"), null);
    const body = (prev: string | null, requestId: string): Unsigned => ({ prev, kind: "observe", requestId, goal: "g", lock: "l", actor: "op:ana", onBehalfOf: "op:ana", serves: [], why: "", inputs: [], results: [], at: "2026-11-01T00:00:00.000Z" });

    const first = sign(body(null, "a"), ana, engine);
    const h1 = await store.append("g", first);
    assert.equal(await store.recordHead("g"), h1);
    await assert.rejects(store.append("g", sign(body(null, "b"), ana, engine)), Contention);
    const h2 = await store.append("g", sign(body(h1, "b"), ana, engine));
    assert.deepEqual((await store.records("g")).map((r) => r.requestId), ["a", "b"]);
    assert.equal(await store.recordHead("g"), h2);
    assert.equal(git("rev-list", "--count", "refs/records/g"), "2");
  });

  it("makes claims first-wins refs released only with their token", async () => {
    const store = new GitStore(dir);
    const body = { goal: "g", scope: "s", actor: "op:ana", onBehalfOf: "op:ana", expires: "2026-11-02T00:00:00.000Z" };
    const lock = await store.claim("g", "s", body);
    assert.ok(lock);
    assert.equal(await store.claim("g", "s", { ...body, actor: "op:bo" }), null);
    assert.deepEqual((await store.claimed("g")).map((c) => c.body.actor), ["op:ana"]);
    assert.equal(await store.release("g", "s", git("rev-parse", "HEAD")), false, "a stale token releases nothing");
    assert.equal(await store.release("g", "s", lock!.token), true);
    assert.deepEqual(await store.claimed("g"), []);
  });

  it("lands a commit by moving the branch only from the expected head", async () => {
    const store = new GitStore(dir);
    const base = (await store.head("main"))!;
    git("checkout", "-q", "-b", "work", base);
    const change = await commit("work", "a.ts", "a\n", "add a");
    git("checkout", "-q", "main");

    assert.equal(await store.candidate("main", base, base, change), change);
    assert.equal(await store.land("main", change, "f".repeat(40)), false);
    assert.equal(await store.land("main", change, base), true);
    assert.equal(await store.head("main"), change);
  });

  it("carries a change onto a moved head with merge-tree, or reports the conflict", async () => {
    const store = new GitStore(dir);
    const head = (await store.head("main"))!;
    git("checkout", "-q", "-b", "feature", head);
    const feature = await commit("feature", "b.ts", "b\n", "add b");
    const moved = await commit("main", "c.ts", "c\n", "add c");

    const candidate = await store.candidate("main", moved, head, feature);
    assert.notEqual(candidate, feature);
    assert.deepEqual(git("rev-list", "--parents", "-n", "1", candidate).split(" ").slice(1).sort(), [moved, feature].sort());
    assert.deepEqual(git("ls-tree", "--name-only", candidate).split("\n").sort(), ["a.ts", "b.ts", "c.ts", "index.ts"]);

    git("checkout", "-q", "-b", "clash", head);
    const clash = await commit("clash", "c.ts", "not c\n", "clash on c");
    await assert.rejects(store.candidate("main", moved, head, clash), MergeConflict);
    git("checkout", "-q", "main");
  });

  it("runs the engine end to end over a repository", async () => {
    const store = new GitStore(dir);
    const who = actors();
    const engine = new Engine<string>({ goals: chain({ workspace: "main" }), store, signer: who.engine, trust: who.keys, now: () => new Date("2026-11-01T12:00:00.000Z") });
    const base = (await store.head("main"))!;
    git("checkout", "-q", "-b", "e2e", base);
    const change = await commit("e2e", "d.ts", "d\n", "add d");
    git("checkout", "-q", "main");

    const out = (await engine.submit({ requestId: "e2e-1", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", why: "d", inputs: evidence(who.runner, change, 90) })) as Landed;
    assert.equal(out.kind, "land");
    assert.equal(out.head, change);
    assert.equal(await store.head("main"), change);
    assert.equal((await engine.read("checkout")).certification, "certified");
    assert.equal(git("log", "-1", "--format=%s", "refs/records/checkout"), `agrestic land ${(await store.recordHead("checkout"))!}`);
  });
});
