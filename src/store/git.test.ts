import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { queueScope } from "../claim.ts";
import { readdirSync } from "node:fs";
import { GitError, GitStore } from "./git.ts";
import { Contention, MergeConflict } from "./store.ts";
import { Engine } from "../engine.ts";
import { attest, attestationId } from "../inputs.ts";
import { recordHash, sign, verifyChain, type Unsigned } from "../record.ts";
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
  dir = await mkdtemp(join(tmpdir(), "mnmx-"));
  git("init", "-q", "-b", "main");
  await writeFile(join(dir, "index.ts"), "export const v = 1;\n");
  git("add", "index.ts");
  git("commit", "-q", "-m", "init");
});
after(() => rm(dir, { recursive: true, force: true }));

describe("GitStore", () => {
  /** One set of keys for every engine over this repository: its chains are verified against them. */
  const people = actors();
  const body = (prev: string | null, requestId: string, goal = "g"): Unsigned => ({ prev, kind: "observe", head: "h", requestId, goal, lock: "l", actor: "op:ana", onBehalfOf: "op:ana", engine: "engine:test", serves: [], why: "", inputs: [], results: [], at: "2026-11-01T00:00:00.000Z" });

  it("keeps each goal's records as commits on its own ref [git.truth#record-refs]", async () => {
    const store = new GitStore(dir);
    const { ana, engine } = actors();
    assert.equal(await store.recordHead("r"), null);
    const first = sign(body(null, "a", "r"), ana, engine);
    await store.write([{ op: "append", goal: "r", record: first }]);
    const second = sign(body(recordHash(first), "b", "r"), ana, engine);
    await store.write([{ op: "append", goal: "r", record: second }]);
    assert.deepEqual((await store.records("r")).map((r) => r.requestId), ["a", "b"]);
    assert.equal(await store.recordHead("r"), recordHash(second));
    assert.equal(git("rev-list", "--count", "refs/records/r"), "2");
    assert.equal(git("cat-file", "-t", "refs/records/r"), "commit");
    assert.equal(await store.recordHead("other"), null, "another goal's chain is untouched");
  });

  it("reads across bounded batches and returns only a requested suffix [records#verify-on-read]", async () => {
    const store = new GitStore(dir);
    const records = [];
    let prev: string | null = null;
    for (let i = 0; i < 67; i++) {
      const record = sign(body(prev, `batch-${i}`, "batched"), people.ana, people.engine);
      await store.write([{ op: "append", goal: "batched", record }]);
      records.push(record);
      prev = recordHash(record);
    }
    assert.deepEqual(await store.records("batched"), records);
    for (const offset of [0, 31, 32, 64, 66]) {
      assert.deepEqual(await store.records("batched", recordHash(records[offset]!)), records.slice(offset + 1));
    }
    assert.deepEqual(await store.records("batched", "missing"), records, "a missing prefix is returned for the engine to refuse");
  });

  it("reopens a long signed history in few Git calls and reads a short extension separately [code.cost#accounting]", async () => {
    // Build the fixture in one import so the test measures reads without thousands of setup processes.
    const goal = "long-history";
    const records = [];
    const commits = [];
    let previous: string | null = null;
    for (let i = 0; i < 1057; i++) {
      const why = i === 700 || i === 701 ? "界".repeat(180_000) : "accepted";
      const record = sign({ ...body(previous, `read-${i}`, goal), why }, people.ana, people.engine);
      records.push(record);
      previous = recordHash(record);
      const text = JSON.stringify(record);
      commits.push([
        `commit refs/records/${goal}`, "committer Test <test@example.org> 1700000000 +0000",
        "data 4", "read", "M 100644 inline record.json", `data ${Buffer.byteLength(text)}`, text, "", "",
      ].join("\n"));
    }
    execFileSync("git", ["fast-import", "--quiet"], { cwd: dir, input: commits.join("") });

    const trace = join(dir, "read-trace");
    const prior = process.env.GIT_TRACE;
    let store: GitStore;
    try {
      process.env.GIT_TRACE = trace;
      store = new GitStore(dir);
    } finally {
      if (prior === undefined) delete process.env.GIT_TRACE;
      else process.env.GIT_TRACE = prior;
    }
    const historyCalls = async () => (await readFile(trace, "utf8")).match(/built-in: git (?:rev-list|cat-file) /g)?.length ?? 0;
    const history = await store.records(goal);
    assert.deepEqual(history, records);
    assert.deepEqual(verifyChain(history, people.keys.verify), { ok: true });
    const cold = await historyCalls();
    assert.ok(cold > 0 && cold <= 16, `${cold} history commands to reopen ${history.length} records`);
    assert.deepEqual(await store.records(goal, recordHash(records.at(-2)!)), records.slice(-1));
    assert.equal(await historyCalls() - cold, 2, "one small walk and one object read for an extension");

    // A commit without a record must fail the entire read, even when earlier records are intact.
    const incomplete = git("commit-tree", "main^{tree}", "-p", GitStore.recordsRef(goal), "-m", "no record");
    git("update-ref", GitStore.recordsRef(goal), incomplete);
    await assert.rejects(store.records(goal), /record\.json is missing/);
  });

  it("accepts one append per chain from its tip, and only one winner [git.truth#one-append]", async () => {
    const store = new GitStore(dir);
    const { ana, engine } = actors();
    const first = sign(body(null, "a", "o"), ana, engine);
    await store.write([{ op: "append", goal: "o", record: first }]);
    const h1 = recordHash(first);
    await assert.rejects(store.write([{ op: "append", goal: "o", record: sign(body(null, "stale", "o"), ana, engine) }]), Contention, "a record naming an old tip loses");
    const left = sign(body(h1, "left", "o"), ana, engine);
    const right = sign(body(h1, "right", "o"), ana, engine);
    await assert.rejects(store.write([{ op: "append", goal: "o", record: left }, { op: "append", goal: "o", record: right }]), /one append per chain/);
    assert.equal(await store.recordHead("o"), h1, "a refused write changes nothing");
    const results = await Promise.allSettled([store.write([{ op: "append", goal: "o", record: left }]), store.write([{ op: "append", goal: "o", record: right }])]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1, "two writes from one tip: one wins");
    assert.equal(git("rev-list", "--count", "refs/records/o"), "2");
  });

  it("applies a write whole or not at all, across refs [git.truth#write]", async () => {
    const store = new GitStore(dir);
    const { ana, engine } = actors();
    const main = (await store.head("main"))!;
    const tip = await store.recordHead("g");
    const record = sign(body(tip, "atomic"), ana, engine);
    const other = sign(body(null, "other", "g2"), ana, engine);
    const input = attest(actors().runner, { name: "artifact:x", subject: main, content: { x: 1 } });

    // The land's expected head is wrong, so the records and the input must not appear either.
    await assert.rejects(store.write([
      { op: "append", goal: "g", record, inputs: [input] },
      { op: "append", goal: "g2", record: other },
      { op: "land", workspace: "main", candidate: main, expectHead: "f".repeat(40) },
    ]), Contention);
    assert.equal(await store.recordHead("g"), tip);
    assert.equal(await store.recordHead("g2"), null);
    assert.equal(await store.input(attestationId(input)), null);
    assert.equal(await store.head("main"), main);

    await store.write([
      { op: "append", goal: "g", record, inputs: [input] },
      { op: "append", goal: "g2", record: other },
      { op: "land", workspace: "main", candidate: main, expectHead: main },
    ]);
    assert.equal(await store.recordHead("g"), recordHash(record));
    assert.equal(await store.recordHead("g2"), recordHash(other));
    assert.equal(await store.head("main"), main);
  });

  it("keeps an admitted input by its hash, in the write of the record that read it [git.truth#inputs-kept]", async () => {
    const store = new GitStore(dir);
    const { ana, engine, runner } = actors();
    const main = (await store.head("main"))!;
    const input = attest(runner, { name: "artifact:kept", subject: main, content: { kept: true } });
    assert.equal(await store.input(attestationId(input)), null);
    await store.write([{ op: "append", goal: "k", record: sign({ ...body(null, "kept", "k"), inputs: [attestationId(input)] }, ana, engine), inputs: [input] }]);
    assert.deepEqual(await store.input(attestationId(input)), input);
    assert.equal(git("cat-file", "-t", `refs/inputs/${attestationId(input)}`), "blob");
  });

  it("keeps equal-payload envelopes independently alongside an existing payload-hash reference", async () => {
    const store = new GitStore(dir);
    const { ana, engine, runner, bo, keys } = actors();
    const goal = "evidence-history";
    const content = { same: true };
    const legacy = attest(runner, { name: "artifact:legacy", subject: "old-head", content });
    const path = join(dir, "legacy-evidence.json");
    await writeFile(path, JSON.stringify(legacy));
    git("update-ref", GitStore.inputRef(legacy.hash), git("hash-object", "-w", path));

    const first = sign({ ...body(null, "legacy", goal), inputs: [legacy.hash] }, ana, engine);
    await store.write([{ op: "append", goal, record: first }]);

    const input = { name: "artifact:evidence", subject: "new-head", content };
    const envelopes = [
      attest(runner, input),
      attest(runner, { ...input, name: "artifact:other" }),
      attest(bo, input),
    ];
    const ids = envelopes.map(attestationId);
    assert.equal(new Set(ids).size, envelopes.length);
    assert.ok(envelopes.every((a) => a.hash === legacy.hash));
    const second = sign({ ...body(recordHash(first), "new", goal), inputs: ids }, ana, engine);
    await store.write([{ op: "append", goal, record: second, inputs: envelopes }]);
    // Reuse an identical envelope on another chain.
    const third = sign({ ...body(null, "reuse", "evidence-reuse"), inputs: [ids[0]!] }, ana, engine);
    await store.write([{ op: "append", goal: third.goal, record: third, inputs: [envelopes[0]!] }]);

    const reopened = new GitStore(dir);
    assert.deepEqual(verifyChain(await reopened.records(goal), keys.verify), { ok: true });
    assert.deepEqual(await reopened.input(first.inputs[0]!), legacy);
    assert.deepEqual(await Promise.all(second.inputs.map((id) => reopened.input(id))), envelopes);
    git("update-ref", GitStore.inputRef(ids[0]!), git("rev-parse", GitStore.inputRef(ids[1]!)));
    assert.equal(await reopened.input(ids[0]!), null, "an envelope at the wrong address does not resolve");
  });

  it("creates a claim ref only if absent and deletes it only if unchanged [git.truth#updates]", async () => {
    const store = new GitStore(dir);
    const body = { goal: "g", scope: "s", actor: "op:ana", onBehalfOf: "op:ana", expires: "2026-11-02T00:00:00.000Z" };
    const lock = await store.claim("g", "s", body);
    assert.ok(lock);
    assert.equal(await store.claim("g", "s", { ...body, actor: "op:bo" }), null);
    assert.deepEqual((await store.claimed("g")).map((c) => c.body.actor), ["op:ana"]);
    await assert.rejects(store.write([{ op: "release", goal: "g", scope: "s", token: git("rev-parse", "HEAD") }]), Contention, "a stale token releases nothing");
    await store.write([{ op: "release", goal: "g", scope: "s", token: lock!.token }]);
    assert.deepEqual(await store.claimed("g"), []);
  });

  it("gives a claim to its first claimant as a ref, and writes nothing for one that cannot win [claims#lock]", async () => {
    const store = new GitStore(dir);
    const body = { goal: "g", scope: "t", actor: "op:ana", onBehalfOf: "op:ana", expires: "2026-11-02T00:00:00.000Z" };
    assert.ok(await store.claim("g", "t", body));
    assert.ok(git("rev-parse", "refs/claims/g/t"));
    const objects = git("count-objects");
    assert.equal(await store.claim("g", "t", { ...body, actor: "op:bo" }), null);
    assert.equal(git("count-objects"), objects, "a losing claim leaves no dangling commit");
    assert.deepEqual((await store.claimed("g")).filter((c) => c.body.scope === "t").map((c) => c.body.actor), ["op:ana"]);
  });

  it("refuses a claim scope that is not one ref component, before writing anything [claims#ref-scopes]", async () => {
    const store = new GitStore(dir);
    const body = { goal: "g", scope: "x", actor: "op:ana", onBehalfOf: "op:ana", expires: "2026-11-02T00:00:00.000Z" };
    const objects = git("count-objects");
    await assert.rejects(store.claim("g", "has space", body), GitError);
    assert.equal(git("count-objects"), objects);

    const who = actors();
    const engine = new Engine<string>({ goals: chain({ workspace: "main" }), store, signer: who.engine, trust: who.keys });
    for (const scope of ["has space", "a/b"]) {
      await assert.rejects(engine.claim({ goal: "checkout", scope, actor: who.ana, estimate: "1h", expects: "x", why: "y" }), /not a valid git ref component/);
    }
    assert.equal(git("count-objects"), objects);
    assert.deepEqual(await store.claimed("checkout"), []);
  });

  it("lands a commit by moving the branch only from the expected head [git.truth#updates]", async () => {
    const store = new GitStore(dir);
    const base = (await store.head("main"))!;
    git("checkout", "-q", "-b", "work", base);
    const change = await commit("work", "a.ts", "a\n", "add a");
    git("checkout", "-q", "main");

    assert.equal(await store.candidate("main", base, base, change), change);
    await assert.rejects(store.write([{ op: "land", workspace: "main", candidate: change, expectHead: "f".repeat(40) }]), Contention);
    await store.write([{ op: "land", workspace: "main", candidate: change, expectHead: base }]);
    assert.equal(await store.head("main"), change);
  });

  it("carries a change onto a moved head with merge-tree, or reports the conflict [git.truth#candidate]", async () => {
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

  it("runs the engine end to end over a repository [git.truth#git-store]", async () => {
    const store = new GitStore(dir);
    const who = people;
    const engine = new Engine<string>({ goals: chain({ workspace: "main" }), store, signer: who.engine, trust: who.keys, now: () => new Date("2026-11-01T12:00:00.000Z") });
    const base = (await store.head("main"))!;
    git("checkout", "-q", "-b", "e2e", base);
    const change = await commit("e2e", "d.ts", "d\n", "add d");
    git("checkout", "-q", "main");
    const tree = () => ({ files: readdirSync(dir).filter((f) => f !== ".git").sort(), index: git("ls-files", "--stage") });
    const untouched = tree();

    const out = (await engine.submit({ requestId: "e2e-1", goal: "checkout", base, change, actor: who.builder, onBehalfOf: "op:ana", why: "d", inputs: evidence(who.runner, change, 90) })) as Landed;
    assert.equal(out.kind, "land");
    assert.equal(out.head, change);
    assert.equal(await store.head("main"), change);
    assert.equal((await engine.read("checkout")).certification, "certified");
    assert.equal(git("log", "-1", "--format=%s", "refs/records/checkout"), `mnmx land ${(await store.recordHead("checkout"))!}`);
    for (const hash of out.records[0]!.inputs) assert.ok(await store.input(hash), "every input the verdict read is in the repository");
    assert.deepEqual(tree(), untouched, "the land moved refs only: the checked-out files and the index are as they were");
  });

  it("lands a change carried onto a moved head with the evidence the runner attested earlier [git.truth#candidate]", async () => {
    const store = new GitStore(dir);
    const who = people;
    const engine = new Engine<string>({ goals: chain({ workspace: "main" }), store, signer: who.engine, trust: who.keys, now: () => new Date("2026-11-01T12:00:00.000Z") });
    const base = (await store.head("main"))!;
    git("checkout", "-q", "-b", "late", base);
    const change = await commit("late", "late.ts", "late\n", "add late");
    const moved = await commit("main", "early.ts", "early\n", "add early");

    // The harness's flow: compute the candidate, have the runner attest it, submit later.
    const candidate = await store.candidate("main", moved, base, change);
    await new Promise((r) => setTimeout(r, 1100)); // cross a second, so a clock-dated merge would differ
    assert.equal(await store.candidate("main", moved, base, change), candidate, "the same head, base and change give the same candidate");
    const out = (await engine.submit({ requestId: "moved-1", goal: "checkout", base, change, actor: who.ana, why: "late", inputs: evidence(who.runner, candidate, 90) })) as Landed;
    assert.equal(out.kind, "land");
    assert.equal(await store.head("main"), candidate);
  });
});

describe("GitStore claim transactions", () => {
  it("reports Git's exit after early stdin closure and refuses incomplete input even on exit zero [git.truth#write]", async () => {
    const who = actors();
    const bin = await mkdtemp(join(dir, "git-bin-"));
    const path = process.env.PATH!;
    // GitStore snapshots its environment. Only this store uses the test executable.
    let store: GitStore;
    try {
      process.env.PATH = bin + ":" + path;
      store = new GitStore(dir);
    } finally {
      process.env.PATH = path;
    }
    const goal = "pipe-work";
    const goals = chain().map(g => g.id === "checkout" ? { ...g, id: goal } : g);
    const engine = new Engine({ goals, store, signer: who.engine, trust: who.keys });
    // Exceed the pipe buffer so the write is outstanding when the reader closes.
    const items = [{ id: "x".repeat(4 * 1024 * 1024), expects: "progress" }];
    for (const code of [73, 0]) {
      await writeFile(join(bin, "git"), `#!/bin/sh
if [ "$1" = hash-object ]; then
  exec 0<&-
  echo "object storage refused" >&2
  exit ${code}
fi
PATH=\${PATH#*:} exec git "$@"
`, { mode: 0o755 });
      await assert.rejects(engine.claimNext({ goal, items, actor: who.ana, why: "admission" }), (error) => {
        assert.ok(error instanceof GitError);
        assert.match(error.message, code ? /hash-object exited 73/ : /stdin/);
        assert.match(error.message, /object storage refused/);
        return true;
      });
      assert.deepEqual(await store.claimed(goal), []);
      assert.equal(await store.recordHead(goal), null);
    }
  });

  it("keeps the Git refusal and publishes neither ref until a queue claim succeeds [claims#lock]", async () => {
    const who = actors();
    const store = new GitStore(dir);
    const goal = "refusal-work";
    const goals = chain().map(g => g.id === "checkout" ? { ...g, id: goal } : g);
    const engine = new Engine({ goals, store, signer: who.engine, trust: who.keys });
    const request = { goal, items: [{ id: "task", expects: "progress" }], actor: who.ana, why: "admission" };
    const ref = GitStore.claimRef(goal, queueScope("task"));
    const lock = join(dir, git("rev-parse", "--git-path", ref) + ".lock");
    await mkdir(dirname(lock), { recursive: true });
    await writeFile(lock, "", { flag: "wx" });
    try {
      await assert.rejects(engine.claimNext(request), (error) => {
        assert.ok(error instanceof Contention);
        assert.match(error.message, /update-ref exited/);
        assert.ok(error.message.includes(ref));
        return true;
      });
      assert.deepEqual(await store.claimed(goal), []);
      assert.equal(await store.recordHead(goal), null);
    } finally {
      await rm(lock);
    }
    assert.equal((await engine.claimNext(request)).status, "claimed");
    assert.equal((await store.claimed(goal)).length, 1);
    assert.equal((await engine.records(goal)).length, 1);
  });

  it("records one no-op submit across independent engines [submit#request-id]", async () => {
    const who = actors();
    const store = new GitStore(dir);
    const goals = chain().map((goal) => goal.id === "checkout" ? { ...goal, id: "atomic-submit", governedBy: [], workspace: "main" } : goal);
    const options = { goals, store, signer: who.engine, trust: who.keys };
    const base = (await store.head("main"))!;
    const request = { requestId: "same-no-op", goal: "atomic-submit", base, change: base, actor: who.ana, why: "No-op" };
    const first = new Engine(options);
    const outcomes = await Promise.all([first.submit(request), new Engine(options).submit(request)]);
    assert.deepEqual({ ...outcomes[0]!, replayed: false }, { ...outcomes[1]!, replayed: false }, "one decision, however it was answered");
    assert.deepEqual(outcomes.map((o) => o.replayed).sort(), [false, true], "one engine recorded it, the other answered from the chain");
    assert.equal((await first.records("atomic-submit")).length, 1);
    assert.equal(await store.head("main"), base);
  });

  it("creates one signed record and one claim atomically across engine instances [claims#lock]", async () => {
    const who = actors();
    const store = new GitStore(dir);
    const options = { goals: chain().map((goal) => goal.id === "checkout" ? { ...goal, id: "atomic-work" } : goal), store, signer: who.engine, trust: who.keys };
    const request = { goal: "atomic-work", scope: "atomic", actor: who.ana, estimate: "1", expects: "progress", why: "claim" };
    const outcomes = await Promise.all([new Engine(options).claim(request), new Engine(options).claim(request)]);
    assert.equal(outcomes.filter((outcome) => outcome.held).length, 1);
    const records = await new Engine(options).records("atomic-work");
    assert.equal(records.filter((record) => record.kind === "claim" && record.claim.scope === "atomic").length, 1);
    const locks = await store.claimed("atomic-work");
    assert.equal(locks.filter((lock) => lock.body.scope === "atomic").length, 1);
    assert.ok(locks.find((lock) => lock.body.scope === "atomic")!.body.nonce);
  });
});

describe("GitStore finds its repository", () => {
  const people = actors();
  const body = (goal: string): Unsigned => ({ prev: null, kind: "observe", head: "h", requestId: "a", goal, lock: "l", actor: "op:ana", onBehalfOf: "op:ana", engine: "engine:test", serves: [], why: "", inputs: [], results: [], at: "2026-11-01T00:00:00.000Z" });
  const append = (goal: string) => [{ op: "append" as const, goal, record: sign(body(goal), people.ana, people.engine) }];

  it("works on a subfolder of a repository, as Git does", async () => {
    await mkdir(join(dir, "sub", "deeper"), { recursive: true });
    const store = new GitStore(join(dir, "sub", "deeper"));
    await store.write(append("from-subfolder"));
    assert.equal(git("cat-file", "-t", "refs/records/from-subfolder"), "commit");
  });

  it("keeps Git settings given in GIT_CONFIG_COUNT", async () => {
    const hooks = await mkdtemp(join(tmpdir(), "mnmx-hooks-"));
    const marker = join(hooks, "ran");
    await writeFile(join(hooks, "reference-transaction"), `#!/bin/sh\necho ran >> '${marker}'\n`, { mode: 0o755 });
    const saved = { count: process.env.GIT_CONFIG_COUNT, key: process.env.GIT_CONFIG_KEY_0, value: process.env.GIT_CONFIG_VALUE_0 };
    Object.assign(process.env, { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.hooksPath", GIT_CONFIG_VALUE_0: hooks });
    try {
      for (const exact of [false, true]) {
        await rm(marker, { force: true });
        await new GitStore(dir, { exactRepository: exact }).write(append(`settings-${exact}`));
        assert.equal(readdirSync(hooks).includes("ran"), true, `exactRepository ${exact}`);
      }
    } finally {
      for (const [name, value] of [["GIT_CONFIG_COUNT", saved.count], ["GIT_CONFIG_KEY_0", saved.key], ["GIT_CONFIG_VALUE_0", saved.value]] as const) {
        if (value === undefined) delete process.env[name]; else process.env[name] = value;
      }
      await rm(hooks, { recursive: true, force: true });
    }
  });

  it("acts only on the named repository when GIT_DIR points elsewhere", async () => {
    const other = await mkdtemp(join(tmpdir(), "mnmx-other-"));
    execFileSync("git", ["init", "-q", "--bare", other]);
    const saved = process.env.GIT_DIR;
    process.env.GIT_DIR = other;
    try {
      await new GitStore(dir, { exactRepository: true }).write(append("named"));
    } finally {
      if (saved === undefined) delete process.env.GIT_DIR; else process.env.GIT_DIR = saved;
    }
    assert.equal(git("cat-file", "-t", "refs/records/named"), "commit");
    assert.equal(execFileSync("git", ["-C", other, "for-each-ref"], { encoding: "utf8" }), "");
    await rm(other, { recursive: true, force: true });
  });
});
