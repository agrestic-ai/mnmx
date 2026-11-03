/**
 * This repository's own harness. It keeps Agrestic's records in this
 * repository's git, under refs/records, so the project's goals gather series,
 * judgments and signals over time like any other workspace's.
 *
 *   npm run self -- observe                 run the runner on main's head and record what it found
 *   npm run self -- judge <goal> <score> <rationale.md> [<commit>]
 *                                           record the goal's judge scoring a commit (default: main's head)
 *   npm run self -- signals [<goal>]        print a goal's signals (default: agrestic)
 *   npm run self -- lock [--check]          write agrestic.lock, or check it is current and list loosenings
 *
 * The identities it signs for keep their keys in .agrestic/keys, which is
 * never committed: the runner, the engine, the harness agent, the judge
 * runner, and the operator they act on behalf of. Run it on a clean checkout:
 * the goals in force are the ones in the working tree.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  Engine,
  GitStore,
  KeyRing,
  changed,
  ed25519Signer,
  judgeIdentity,
  loosenings,
  readLockfile,
  writeLockfile,
  LOCKFILE,
  type Signer,
} from "@agrestic/engine";
import goals from "../goals/index.ts";
import { run } from "./runner.ts";

const OPERATOR = "op:kyle";
const PROJECT = "agrestic";
const root = git(["rev-parse", "--show-toplevel"], process.cwd());
const home = join(root, ".agrestic");

const trust = new KeyRing();
const signer = (id: string): Signer => {
  const dir = join(home, "keys");
  const file = join(dir, `${id.replace(/[^a-z0-9.-]/gi, "_")}.pem`);
  const kept = existsSync(file) ? readFileSync(file, "utf8") : undefined;
  const key = ed25519Signer(id, kept);
  if (!kept) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(file, key.privateKey, { mode: 0o600 });
  }
  trust.add(id, key.publicKey);
  return key.signer;
};
const runner = signer("runner:self");
const judgeRunner = signer("runner:judge");
const harness = signer("agent:harness");
const engineSigner = signer("engine:self");
signer(OPERATOR);

const engine = new Engine({ goals, store: new GitStore(root), signer: engineSigner, trust });
const workspace = engine.graph.get(PROJECT).workspace!;
const head = () => git(["rev-parse", `refs/heads/${workspace}`], root);

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case "observe":
    await observe();
    break;
  case "judge":
    await judge(args);
    break;
  case "signals":
    console.log(JSON.stringify(await engine.signals(args[0] ?? PROJECT), null, 2));
    break;
  case "lock":
    await lock(args.includes("--check"));
    break;
  default:
    throw new Error("usage: self.ts observe | judge <goal> <score> <rationale.md> [<commit>] | signals [<goal>] | lock [--check]");
}

/** Check out main's head apart from this working tree, run the runner there, and record an observe. */
async function observe(): Promise<void> {
  const subject = head();
  const dir = join(home, "run");
  rmSync(dir, { recursive: true, force: true });
  git(["worktree", "prune"], root);
  git(["worktree", "add", "--detach", dir, subject], root);
  try {
    const found = await run(dir, subject, goals, runner);
    const record = await engine.observe({
      goal: PROJECT,
      requestId: `observe:${subject.slice(0, 12)}:${new Date().toISOString()}`,
      actor: harness,
      onBehalfOf: OPERATOR,
      inputs: found.inputs,
      why: `the runner on ${workspace} at ${subject.slice(0, 12)}`,
    });
    for (const r of record.results) console.log(`  ${r.verdict.padEnd(7)} ${r.goal}${r.value !== undefined ? ` = ${r.value}` : ""}${r.reason ? ` — ${r.reason}` : ""}`);
    for (const m of found.mistagged) console.log(`  mistagged: ${m}`);
    for (const u of found.undemonstrated) console.log(`  undemonstrated: ${u}`);
  } finally {
    git(["worktree", "remove", "--force", dir], root);
  }
}

/** Record a score the goal's judge gave, run by the judge runner at the judge's current definition. */
async function judge([id, score, rationale, commit]: string[]): Promise<void> {
  if (!id || !score || !rationale) throw new Error("usage: self.ts judge <goal> <score> <rationale.md> [<commit>]");
  const goal = engine.graph.get(id);
  if (!goal.judge) throw new Error(`${id} has no judge`);
  const subject = commit ? git(["rev-parse", `${commit}^{commit}`], root) : head();
  const revision = git(["log", "-1", "--format=%H", subject, "--", "goals/judges"], root);
  const record = await engine.judge({
    goal: id,
    requestId: `judge:${id}:${subject.slice(0, 12)}:${revision.slice(0, 12)}`,
    subject,
    score: Number(score),
    actor: judgeRunner,
    onBehalfOf: OPERATOR,
    judge: judgeIdentity(goal.judge, revision),
    why: readFileSync(rationale, "utf8").trim(),
  });
  console.log(`${id} ${record.judgment!.score} by ${record.judgment!.judge} on ${subject.slice(0, 12)}`);
}

/** The lockfile pins what the project resolves to; a stale one, or one that loosens, is reported. */
async function lock(check: boolean): Promise<void> {
  const path = join(root, LOCKFILE);
  const current = engine.lockfile();
  if (!check) {
    await writeLockfile(current, path);
    console.log(`wrote ${LOCKFILE}`);
    return;
  }
  const committed = await readLockfile(path);
  const stale = committed ? changed(committed, current) : Object.keys(current.goals);
  for (const id of stale) {
    const before = committed?.goals[id];
    const now = current.goals[id];
    const loosened = before && now ? loosenings(before, now) : [];
    console.log(`${id}: lock changed${loosened.length ? `; loosens ${loosened.map((l) => l.measure).join(", ")}` : ""}`);
  }
  if (stale.length) process.exitCode = 1;
  else console.log(`${LOCKFILE} is current`);
}

function git(args: string[], cwd: string): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}
