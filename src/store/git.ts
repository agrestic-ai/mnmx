/**
 * The real store: a git repository. Records are commits on
 * `refs/records/<goal>`, claims are `refs/claims/<goal>/<scope>`, a workspace
 * is a branch, attested inputs are blobs under `refs/inputs/<hash>`, and a
 * write is one `git update-ref --stdin` transaction with an expected old
 * value on every ref, which is compare-and-swap across all of them at once.
 * A change is a commit; landing it on a head that moved goes through
 * `git merge-tree`, so it is checked as it will land.
 *
 * Point it at a bare or server-side repository: it moves refs and never
 * touches a working tree, so a checked-out branch it lands would be left with
 * a stale index.
 */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { finished } from "node:stream/promises";
import { repositoryEnv } from "./gitenv.ts";
import { hashOf, short, type Hash } from "../hash.ts";
import type { GoalId } from "../goal.ts";
import { attestationId, type Attestation } from "../inputs.ts";
import { recordHash, type Record } from "../record.ts";
import { Contention, MergeConflict, oneAppendPerChain, type ClaimBody, type ClaimLock, type Store, type Write } from "./store.ts";

const ZERO = "0".repeat(40);
// Amortize Git startup on a full read. Extensions usually need just the newest few records.
const FULL_WALK = 512;
const SHORT_WALK = 32;
const BATCH_BYTES = 1024 * 1024;

export class GitError extends Error {
  override name = "GitError";
}

export type GitStoreOptions = {
  /** Identity on the commits the engine writes. */
  committer?: { name: string; email: string };
  /** Name `dir` to Git as the exact repository (its `.git` or itself) instead of letting Git search. */
  exactRepository?: boolean;
};

export class GitStore implements Store<Hash> {
  readonly dir: string;
  readonly #env: NodeJS.ProcessEnv;

  constructor(dir: string, options: GitStoreOptions = {}) {
    this.dir = dir;
    const who = options.committer ?? { name: "mnmx", email: "engine@mnmx.invalid" };
    this.#env = {
      ...(options.exactRepository ? repositoryEnv(dir) : process.env),
      GIT_AUTHOR_NAME: who.name,
      GIT_AUTHOR_EMAIL: who.email,
      GIT_COMMITTER_NAME: who.name,
      GIT_COMMITTER_EMAIL: who.email,
    };
  }

  static recordsRef = (goal: GoalId): string => `refs/records/${goal}`;
  static claimRef = (goal: GoalId, scope: string): string => `refs/claims/${goal}/${scope}`;
  static inputRef = (hash: Hash): string => `refs/inputs/${hash}`;

  // ---- reads

  async recordHead(goal: GoalId): Promise<Hash | null> {
    const commit = await this.#tip(GitStore.recordsRef(goal));
    return commit ? recordHash(await this.#readJson<Record>(commit, "record.json")) : null;
  }

  // Keep short reads to one cat-file call. Size larger requests before buffering the bodies.
  async #recordBatches(paths: string[]): Promise<string[]> {
    const input = paths.join("\n") + "\n";
    if (paths.length <= SHORT_WALK) return [input];

    const sizes = (await this.#git(["cat-file", "--batch-check=%(objectsize)"], input)).split("\n");
    const batches: string[] = [];
    let batch = "";
    let bytes = 0;
    for (const [i, path] of paths.entries()) {
      const size = Number(sizes[i]);
      if (!Number.isSafeInteger(size) || size < 0) throw new GitError(`${path} is missing from the repository`);
      // A record larger than the target is read alone.
      if (batch && bytes + size > BATCH_BYTES) {
        batches.push(batch);
        batch = "";
        bytes = 0;
      }
      batch += `${path}\n`;
      bytes += size;
    }
    if (batch) batches.push(batch);
    return batches;
  }

  /** Walk bounded batches from the tip, stopping at the caller's verified record. */
  async records(goal: GoalId, after?: Hash): Promise<Record[]> {
    let cursor = await this.#tip(GitStore.recordsRef(goal));
    const newestFirst: Record[] = [];
    const limit = after === undefined ? FULL_WALK : SHORT_WALK;
    while (cursor) {
      const page = await this.#git(["rev-list", `--max-count=${limit}`, "--parents", cursor]);
      const rows = page.split("\n").filter(Boolean).map((line) => line.split(" "));
      if (rows.some((row) => row.length > 2)) throw new GitError(`record chain for ${goal} has a merge`);
      const paths = rows.map(([commit]) => `${commit}:record.json`);
      for (const batch of await this.#recordBatches(paths)) {
        const out = await this.#run(["cat-file", "--batch"], batch);
        for (const text of parseBatch(out)) {
          const record = JSON.parse(text) as Record;
          if (after !== undefined && recordHash(record) === after) return newestFirst.reverse();
          newestFirst.push(record);
        }
      }
      cursor = rows.at(-1)?.[1] ?? null;
    }
    return newestFirst.reverse();
  }

  async input(hash: Hash): Promise<Attestation | null> {
    const blob = await this.#tip(GitStore.inputRef(hash));
    if (!blob) return null;
    const input = JSON.parse(await this.#git(["cat-file", "blob", blob])) as Attestation;
    if (!input || hashOf(input.content) !== input.hash) return null;
    const address = hash.startsWith("attestation-v1-") ? attestationId(input) : input.hash;
    return address === hash ? input : null;
  }

  async claimed(goal: GoalId): Promise<ClaimLock[]> {
    const out = await this.#git(["for-each-ref", "--format=%(objectname)", `refs/claims/${goal}/`]);
    const commits = out.split("\n").filter(Boolean);
    return Promise.all(commits.map(async (c) => ({ body: await this.#readJson<ClaimBody>(c, "claim.json"), token: c })));
  }

  async head(workspace: string): Promise<Hash | null> {
    return this.#tip(`refs/heads/${workspace}`);
  }

  async candidate(workspace: string, head: Hash | null, base: Hash, change: Hash): Promise<Hash> {
    await this.#git(["rev-parse", "--verify", "-q", `${change}^{commit}`]).catch(() => {
      throw new GitError(`change ${change} is not a commit`);
    });
    if (head === null || head === base) return change;
    const tree = await this.#git(["merge-tree", "--write-tree", "--merge-base", base, head, change]).catch((e: Error) => {
      throw new MergeConflict(`${short(change)} conflicts with ${workspace} at ${short(head)}:\n${e.message}`);
    });
    // The candidate is what the runner attests, so it must be a function of head, base and change alone:
    // the merge commit takes its parents' latest date, never the clock.
    const at = Math.max(...(await this.#git(["show", "-s", "--format=%ct", head, change])).split("\n").map(Number));
    const date = `${at} +0000`;
    const message = `mnmx land ${short(change)} on ${workspace}`;
    return this.#git(["commit-tree", tree.trim(), "-p", head, "-p", change, "-m", message], undefined, { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
  }

  // ---- writes

  async claim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock | null> {
    const ref = GitStore.claimRef(goal, scope);
    if (await this.#tip(ref)) return null;
    const lock = await this.prepareClaim(goal, scope, body);
    const created = await this.#git(["update-ref", ref, lock.token, ZERO]).then(() => true, () => false);
    return created ? lock : null;
  }

  async prepareClaim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock> {
    const ref = GitStore.claimRef(goal, scope);
    await this.#git(["check-ref-format", ref]).catch(() => {
      throw new GitError(`${ref} is not a valid ref name`);
    });
    const token = await this.#commitJson(`mnmx claim ${goal}/${scope}`, "claim.json", body, []);
    return { body, token };
  }

  /**
   * Objects first, refs second. Commits and blobs are content-addressed and
   * harmless on their own; the ref transaction is what makes anything real,
   * and git applies all of its updates or none.
   */
  async write(writes: Write[]): Promise<void> {
    oneAppendPerChain(writes);
    const lines = ["start"];
    const inputs = new Map<Hash, string>();
    for (const w of writes) {
      if (w.op === "append") {
        const ref = GitStore.recordsRef(w.goal);
        const parent = await this.#tip(ref);
        const current = parent ? recordHash(await this.#readJson<Record>(parent, "record.json")) : null;
        if (w.record.prev !== current) throw new Contention(`record chain for ${w.goal} moved: expected ${w.record.prev}, at ${current}`);
        const commit = await this.#commitJson(`mnmx ${w.record.kind} ${recordHash(w.record)}`, "record.json", w.record, parent ? [parent] : []);
        lines.push(`update ${ref} ${commit} ${parent ?? ZERO}`);
        for (const a of w.inputs ?? []) inputs.set(attestationId(a), JSON.stringify(a, null, 2) + "\n");
      } else if (w.op === "land") {
        lines.push(`update refs/heads/${w.workspace} ${w.candidate} ${w.expectHead ?? ZERO}`);
      } else if (w.op === "claim") {
        const record = writes.find((entry) => entry.op === "append" && entry.goal === w.goal);
        if (!record || record.op !== "append" || record.record.kind !== "claim") throw new Error("claim creation requires its signed claim record");
        lines.push(`create ${GitStore.claimRef(w.goal, w.scope)} ${w.lock.token}`);
      } else if (w.op === "verify-claim") {
        lines.push(`verify ${GitStore.claimRef(w.goal, w.scope)} ${w.token}`);
      } else {
        lines.push(`delete ${GitStore.claimRef(w.goal, w.scope)} ${w.token}`);
      }
    }
    for (const [id, snapshot] of inputs) lines.push(`update ${GitStore.inputRef(id)} ${await this.#blob(snapshot)}`);
    lines.push("prepare", "commit");
    await this.#git(["update-ref", "--stdin"], lines.join("\n") + "\n").catch((e: Error) => {
      throw new Contention(`write refused: ${e.message}`);
    });
  }

  // ---- plumbing

  async #tip(ref: string): Promise<Hash | null> {
    return this.#git(["rev-parse", "--verify", "-q", ref]).then((s) => s || null, () => null);
  }

  async #blob(text: string): Promise<Hash> {
    return this.#git(["hash-object", "-w", "--stdin"], text);
  }

  async #commitJson(message: string, file: string, value: unknown, parents: Hash[]): Promise<Hash> {
    const blob = await this.#blob(JSON.stringify(value, null, 2) + "\n");
    const tree = await this.#git(["mktree"], `100644 blob ${blob}\t${file}\n`);
    return this.#git(["commit-tree", tree, ...parents.flatMap((p) => ["-p", p]), "-m", message]);
  }

  async #readJson<T>(commit: Hash, file: string): Promise<T> {
    return JSON.parse(await this.#git(["show", `${commit}:${file}`])) as T;
  }

  async #git(args: string[], input?: string, env?: NodeJS.ProcessEnv): Promise<string> {
    return (await this.#run(args, input, env)).toString("utf8").trim();
  }

  async #run(args: string[], input?: string, env?: NodeJS.ProcessEnv): Promise<Buffer> {
    const child = spawn("git", args, { cwd: this.dir, env: { ...this.#env, ...env }, stdio: ["pipe", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let err = "";
    child.stdout.on("data", (d: Buffer) => out.push(d));
    child.stderr.setEncoding("utf8").on("data", (d: string) => (err += d));

    // Git can close stdin before writing its diagnostic. Drain both outputs before
    // deciding which failure to report, even when the pipe fails first.
    const written = finished(child.stdin, { readable: false }).catch((error: Error) => error);
    const closed = once(child, "close");
    child.stdin.end(input);
    const [code, signal] = await closed.catch((error: Error) => {
      throw new GitError(error.message, { cause: error });
    });
    const inputError = await written;
    const stdout = Buffer.concat(out);
    if (code !== 0) {
      const status = signal ? `terminated by ${signal}` : `exited ${code}`;
      const detail = err.trim() || stdout.toString("utf8").trim() || inputError?.message;
      throw new GitError(`git ${args[0]} ${status}` + (detail ? `: ${detail}` : ""), { cause: inputError });
    }
    if (inputError) {
      const diagnostic = err.trim();
      throw new GitError(`git ${args[0]} stdin: ${inputError.message}` + (diagnostic ? `\n${diagnostic}` : ""), { cause: inputError });
    }
    return stdout;
  }
}

/** `cat-file --batch` output: a header line, the object's bytes, a newline, repeated. */
function parseBatch(out: Buffer): string[] {
  const items: string[] = [];
  let i = 0;
  while (i < out.length) {
    const nl = out.indexOf(10, i);
    const header = out.subarray(i, nl).toString("utf8").split(" ");
    if (header[1] === "missing") throw new GitError(`${header[0]} is missing from the repository`);
    const size = Number(header[2]);
    items.push(out.subarray(nl + 1, nl + 1 + size).toString("utf8"));
    i = nl + 1 + size + 1;
  }
  return items;
}
