/**
 * The engine is headless. It keeps goals, evidence and history, and decides what
 * may land. It does not run agents or choose what to work on: harnesses do,
 * through `read`, `check` and `submit`. Everything else here is what those
 * three need, or what the records make possible afterwards.
 */
import { short, type Hash } from "./hash.ts";
import type { Goal, GoalId } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { lockfile, type Lockfile } from "./lock.ts";
import { recordHash, sign, verify, verifyChain, type Record, type Unsigned } from "./record.ts";
import { loosenings, resolve, type Resolution } from "./resolve.ts";
import type { Signer, Trust } from "./signing.ts";
import { Contention, type Store, type Write } from "./store/store.ts";
import { Queue } from "./queue.ts";
import type { Context, Entry } from "./context.ts";
import { checkpoint, claim, release, type CheckpointRequest, type ClaimRequest, type Claimed, type Held, type ReleaseRequest } from "./claim.ts";
import { check, observe, submit, type Observation, type Outcome, type Preview, type Submission } from "./submit.ts";
import { due, read, type Due, type View } from "./read.ts";
import { series, type Point, type SeriesOptions } from "./series.ts";
import { signals, type Signals } from "./signals.ts";
import { judge, type JudgmentRequest } from "./judge.ts";

export type EngineOptions<Change> = {
  /** The goals in force. A change to goal files applies only after `reload`. */
  goals: Iterable<Goal>;
  store: Store<Change>;
  /** The engine's own identity; it co-signs every record it appends. Its key is in the trust ring too. */
  signer: Signer;
  /** Whom to trust: the people, agents, runners and engines whose keys the operator holds. */
  trust: Trust;
  now?: () => Date;
};

/** A chain read from the store does not verify: a link or a signature is wrong. */
export class ChainError extends Error {
  override name = "ChainError";
  readonly goal: GoalId;
  readonly at: number;
  constructor(goal: GoalId, at: number, reason: string) {
    super(`record chain for ${goal} is broken at ${at}: ${reason}`);
    this.goal = goal;
    this.at = at;
  }
}

export class Engine<Change = unknown> {
  readonly #resolved = new Map<GoalId, Resolution>();
  readonly #chains = new Map<GoalId, { head: Hash | null; records: Record[] }>();
  readonly #queue = new Queue();
  readonly #ctx: Context<Change>;

  constructor(options: EngineOptions<Change>) {
    this.#ctx = {
      graph: new GoalGraph(options.goals),
      store: options.store,
      signer: options.signer,
      trust: options.trust,
      now: options.now ?? (() => new Date()),
      resolve: (id) => this.resolve(id),
      records: (id) => this.records(id),
      recordsFor: (id) => this.recordsFor(id),
      record: (entry) => this.#record(entry),
      commit: (entries, writes) => this.#commit(entries, writes ?? []),
    };
  }

  // ---- goals in force

  get graph(): GoalGraph {
    return this.#ctx.graph;
  }

  get goals(): Goal[] {
    return this.#ctx.graph.all();
  }

  /**
   * No self-grading: a submit that edits goals is checked against the goals in
   * force before it. After it lands, the harness reloads, and the new goals
   * apply to later changes only.
   */
  reload(goals: Iterable<Goal>): void {
    this.#ctx.graph = new GoalGraph(goals);
    this.#resolved.clear();
  }

  resolve(goal: GoalId): Resolution {
    let r = this.#resolved.get(goal);
    if (!r) {
      r = resolve(this.#ctx.graph, goal);
      this.#resolved.set(goal, r);
    }
    return r;
  }

  lockfile(ids?: GoalId[]): Lockfile {
    return lockfile(this.#ctx.graph, ids);
  }

  /** What a proposed goal set would loosen: the evidence a loosening must carry is checked against this. */
  loosenings(next: Iterable<Goal>): Array<{ goal: GoalId; loosened: ReturnType<typeof loosenings> }> {
    const after = new GoalGraph(next);
    return this.#ctx.graph
      .workspaces()
      .filter((g) => after.has(g.id))
      .map((g) => ({ goal: g.id, loosened: loosenings(this.resolve(g.id), resolve(after, g.id)) }))
      .filter((x) => x.loosened.length > 0);
  }

  // ---- the three calls

  read(goal: GoalId): Promise<View> {
    return read(this.#ctx, goal);
  }

  check(submission: Submission<Change>): Promise<Preview> {
    return check(this.#ctx, submission);
  }

  submit(submission: Submission<Change>): Promise<Outcome> {
    return submit(this.#ctx, this.#queue, submission);
  }

  // ---- around them

  due(): Promise<Due> {
    return due(this.#ctx);
  }

  claim(request: ClaimRequest): Promise<Claimed | Held> {
    return claim(this.#ctx, request);
  }

  checkpoint(request: CheckpointRequest): Promise<Record> {
    return checkpoint(this.#ctx, request);
  }

  release(request: ReleaseRequest): Promise<boolean> {
    return release(this.#ctx, request);
  }

  observe(observation: Observation): Promise<Record> {
    return observe(this.#ctx, observation);
  }

  judge(request: JudgmentRequest): Promise<Record> {
    return judge(this.#ctx, request);
  }

  // ---- what the records make possible

  /**
   * A goal's own chain, verified: every link, every actor signature and every
   * engine co-signature, against the trust ring. Nothing read from the store
   * is believed until it passes. A verified chain is kept, and when its tip
   * moves only the new records are read and verified, as an extension of it.
   */
  async records(goal: GoalId): Promise<Record[]> {
    const { store, trust } = this.#ctx;
    const head = await store.recordHead(goal);
    const known = this.#chains.get(goal) ?? { head: null, records: [] };
    if (known.head === head) return known.records;
    const fresh = known.head === null ? await store.records(goal) : await store.records(goal, known.head);
    if (!fresh.length) {
      if (known.head !== null) throw new ChainError(goal, known.records.length, `the verified tip ${short(known.head)} is gone`);
      return known.records;
    }
    const result = verifyChain(fresh, trust.verify, known.head);
    if (!result.ok) throw new ChainError(goal, known.records.length + result.at, result.reason);
    const records = [...known.records, ...fresh];
    this.#chains.set(goal, { head: recordHash(fresh.at(-1)!), records });
    return records;
  }

  /** A goal's chain plus those of every workspace it governs, in time order. */
  async recordsFor(goal: GoalId): Promise<Record[]> {
    const graph = this.#ctx.graph;
    const ids = new Set<GoalId>([goal]);
    const stack = [goal];
    while (stack.length) for (const g of graph.governs(stack.pop()!)) if (!ids.has(g.id)) (ids.add(g.id), stack.push(g.id));
    const chains = await Promise.all([...ids].map((id) => this.records(id)));
    return chains.flat().sort((a, b) => a.at.localeCompare(b.at));
  }

  async series(goal: GoalId, measure: string, options?: SeriesOptions): Promise<Point[]> {
    return series(await this.recordsFor(goal), measure, options);
  }

  signals(goal: GoalId): Promise<Signals> {
    return signals(this.#ctx, goal);
  }

  // ---- the one way to write

  async #record(entry: Entry): Promise<Record> {
    return (await this.#commit([entry], []))[0]!;
  }

  /**
   * Sign and co-sign every record against the chain tips of this moment, then
   * hand the store one write holding them and every other update. The store
   * applies all or none. If only chains could have moved, try again from the
   * new tips; if a workspace head is among the writes, the caller must
   * re-measure against it, so the Contention is theirs.
   */
  async #commit(entries: Entry[], writes: Write[]): Promise<Record[]> {
    const { store, signer, trust, now } = this.#ctx;
    const attempts = writes.some((w) => w.op === "land") ? 1 : 3;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const records: Record[] = [];
      const appends: Write[] = [];
      for (const { body, actor, inputs } of entries) {
        const prev = await store.recordHead(body.goal);
        const unsigned: Unsigned = { ...body, prev, at: now().toISOString(), engine: signer.id, lock: body.lock ?? this.resolve(body.goal).lock };
        const record = sign(unsigned, actor, signer);
        if (!verify(record, trust.verify)) throw new Error(`no trusted key for ${actor.id} or ${signer.id}`);
        records.push(record);
        appends.push({ op: "append", goal: body.goal, record, ...(inputs ? { inputs } : {}) });
      }
      try {
        await store.write([...appends, ...writes]);
        return records;
      } catch (e) {
        if (!(e instanceof Contention) || attempt === attempts - 1) throw e;
      }
    }
    throw new Contention("unreachable");
  }
}
