/**
 * The real store: a git repository. Records are signed commits on
 * `refs/records/<goal>`, claims are `refs/claims/<goal>/<scope>`, a workspace
 * is a branch, and every write is `git update-ref` with an expected old value,
 * which is compare-and-swap. A change is a commit; landing it on a head that
 * moved goes through `git merge-tree`, so it is checked as it will land.
 *
 * Point it at a bare or server-side repository: it moves refs and never
 * touches a working tree, so a checked-out branch it lands would be left with
 * a stale index.
 */
import { spawn } from "node:child_process";
import type { Hash } from "../hash.ts";
import type { GoalId } from "../goal.ts";
import { recordHash, type Record } from "../record.ts";
import { Contention, MergeConflict, type ClaimBody, type ClaimLock, type Store } from "./store.ts";

const ZERO = "0".repeat(40);

export class GitError extends Error {
  override name = "GitError";
}

export type GitStoreOptions = {
  /** Identity on the commits the engine writes. */
  committer?: { name: string; email: string };
};

export class GitStore implements Store<Hash> {
  readonly dir: string;
  readonly #env: NodeJS.ProcessEnv;

  constructor(dir: string, options: GitStoreOptions = {}) {
    this.dir = dir;
    const who = options.committer ?? { name: "agrestic", email: "engine@agrestic.invalid" };
    this.#env = {
      ...process.env,
      GIT_AUTHOR_NAME: who.name,
      GIT_AUTHOR_EMAIL: who.email,
      GIT_COMMITTER_NAME: who.name,
      GIT_COMMITTER_EMAIL: who.email,
    };
  }

  static recordsRef = (goal: GoalId): string => `refs/records/${goal}`;
  static claimRef = (goal: GoalId, scope: string): string => `refs/claims/${goal}/${scope}`;

  // ---- records

  async recordHead(goal: GoalId): Promise<Hash | null> {
    const commit = await this.#tip(GitStore.recordsRef(goal));
    if (!commit) return null;
    return recordHash(await this.#readJson<Record>(commit, "record.json"));
  }

  async append(goal: GoalId, record: Record): Promise<Hash> {
    const ref = GitStore.recordsRef(goal);
    const parent = await this.#tip(ref);
    const current = parent ? recordHash(await this.#readJson<Record>(parent, "record.json")) : null;
    if (record.prev !== current) throw new Contention(`record chain for ${goal} moved: expected ${record.prev}, at ${current}`);

    const hash = recordHash(record);
    const commit = await this.#commitJson(`agrestic ${record.kind} ${hash}`, "record.json", record, parent ? [parent] : []);
    await this.#updateRef(ref, commit, parent ?? ZERO).catch(() => {
      throw new Contention(`record chain for ${goal} moved while appending`);
    });
    return hash;
  }

  async records(goal: GoalId): Promise<Record[]> {
    const tip = await this.#tip(GitStore.recordsRef(goal));
    if (!tip) return [];
    const commits = (await this.#git(["rev-list", "--reverse", tip])).split("\n").filter(Boolean);
    return Promise.all(commits.map((c) => this.#readJson<Record>(c, "record.json")));
  }

  // ---- claims

  async claim(goal: GoalId, scope: string, body: ClaimBody): Promise<ClaimLock | null> {
    const commit = await this.#commitJson(`agrestic claim ${goal}/${scope}`, "claim.json", body, []);
    const created = await this.#updateRef(GitStore.claimRef(goal, scope), commit, ZERO).then(() => true, () => false);
    return created ? { body, token: commit } : null;
  }

  async claimed(goal: GoalId): Promise<ClaimLock[]> {
    const out = await this.#git(["for-each-ref", "--format=%(objectname)", `refs/claims/${goal}/`]);
    const commits = out.split("\n").filter(Boolean);
    return Promise.all(commits.map(async (c) => ({ body: await this.#readJson<ClaimBody>(c, "claim.json"), token: c })));
  }

  async release(goal: GoalId, scope: string, token: string): Promise<boolean> {
    return this.#git(["update-ref", "-d", GitStore.claimRef(goal, scope), token]).then(() => true, () => false);
  }

  // ---- workspace (a branch)

  async head(workspace: string): Promise<Hash | null> {
    return this.#tip(`refs/heads/${workspace}`);
  }

  async candidate(workspace: string, head: Hash | null, base: Hash, change: Hash): Promise<Hash> {
    await this.#git(["rev-parse", "--verify", "-q", `${change}^{commit}`]).catch(() => {
      throw new GitError(`change ${change} is not a commit`);
    });
    if (head === null || head === base) return change;
    const tree = await this.#git(["merge-tree", "--write-tree", "--merge-base", base, head, change]).catch((e: Error) => {
      throw new MergeConflict(`${change.slice(0, 12)} conflicts with ${workspace} at ${head.slice(0, 12)}:\n${e.message}`);
    });
    return this.#git(["commit-tree", tree.trim(), "-p", head, "-p", change, "-m", `agrestic land ${change.slice(0, 12)} on ${workspace}`]);
  }

  async land(workspace: string, candidate: Hash, expectHead: Hash | null): Promise<boolean> {
    return this.#updateRef(`refs/heads/${workspace}`, candidate, expectHead ?? ZERO).then(() => true, () => false);
  }

  // ---- plumbing

  async #tip(ref: string): Promise<Hash | null> {
    return this.#git(["rev-parse", "--verify", "-q", ref]).then((s) => s || null, () => null);
  }

  async #updateRef(ref: string, next: Hash, expected: Hash): Promise<void> {
    await this.#git(["update-ref", ref, next, expected]);
  }

  async #commitJson(message: string, file: string, value: unknown, parents: Hash[]): Promise<Hash> {
    const blob = await this.#git(["hash-object", "-w", "--stdin"], JSON.stringify(value, null, 2) + "\n");
    const tree = await this.#git(["mktree"], `100644 blob ${blob}\t${file}\n`);
    return this.#git(["commit-tree", tree, ...parents.flatMap((p) => ["-p", p]), "-m", message]);
  }

  async #readJson<T>(commit: Hash, file: string): Promise<T> {
    return JSON.parse(await this.#git(["show", `${commit}:${file}`])) as T;
  }

  #git(args: string[], input?: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const child = spawn("git", args, { cwd: this.dir, env: this.#env, stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      let err = "";
      child.stdout.setEncoding("utf8").on("data", (d: string) => (out += d));
      child.stderr.setEncoding("utf8").on("data", (d: string) => (err += d));
      child.on("error", (e) => reject(new GitError(e.message)));
      child.on("close", (code) => (code === 0 ? resolve(out.trim()) : reject(new GitError((err || out).trim() || `git ${args[0]} exited ${code}`))));
      child.stdin.end(input ?? "");
    });
  }
}
