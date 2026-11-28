import { resolveContext } from "./goal-context.ts";
/**
 * The engine is headless. It keeps goals, evidence and history, and decides what
 * may land. It does not run agents or choose what to work on: harnesses do,
 * through `read`, `check` and `submit`. Everything else here is what those
 * three need, or what the records make possible afterwards.
 */
import { History } from "./history.ts";
import { short, type Hash } from "./hash.ts";
import type { Goal, GoalId } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { lockfile, type Lockfile } from "./lock.ts";
import { immutableRecord, recordHash, sign, verify, verifyChain, type Record, type Unsigned } from "./record.ts";
import { loosenings, resolve, type Resolution } from "./resolve.ts";
import type { Signer, Trust } from "./signing.ts";
import { Contention, type Store, type Write } from "./store/store.ts";
import { Queue } from "./queue.ts";
import type { Context, Entry } from "./context.ts";
import { checkpoint, claim, claimNext, type ClaimNextRequest, type ClaimNextResult, release, type CheckpointRequest, type ClaimRequest, type Claimed, type Held, type ReleaseRequest } from "./claim.ts";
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
  #resolved = new Map<GoalId, Resolution>();
  readonly #chains = new Map<GoalId, History>();
  readonly #reads = new Queue();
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
      history: (id) => this.#history(id),
      recordsFor: (id) => this.recordsFor(id),
      record: (entry) => this.#record(entry),
      commit: (entries, writes, expectedHeads) => this.#commit(entries, writes ?? [], expectedHeads),
    };
  }

  // ---- goals in force

  get graph(): GoalGraph {
    return this.#ctx.graph;
  }

  /**
   * No self-grading: a submit that edits goals is checked against the goals in
   * force before it. After it lands, the harness reloads, and the new goals
   * apply to later changes only.
   */
  reload(goals: Iterable<Goal>): void {
    this.#ctx.graph = new GoalGraph(goals);
    this.#resolved = new Map();
  }

  resolve(goal: GoalId): Resolution {
    let r = this.#resolved.get(goal);
    if (!r) {
      r = resolve(this.#ctx.graph, goal);
      this.#resolved.set(goal, r);
    }
    return r;
  }

  context(id: GoalId) { return resolveContext(this.#ctx.graph, id); }

  contextChanges(goals: Iterable<Goal>) {
    const next = new GoalGraph(goals);
    const ids = [...new Set([...this.graph.all(), ...next.all()].map(g => g.id))].sort();
    return ids.flatMap(goal => {
      const before = this.graph.has(goal) ? resolveContext(this.graph, goal) : undefined;
      const after = next.has(goal) ? resolveContext(next, goal) : undefined;
      return before?.hash === after?.hash ? [] : [{ goal, before, after }];
    });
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

  /** An operation keeps the policy it started with, even if the harness reloads while it awaits I/O. */
  #snapshot(): Context<Change> {
    const graph = this.#ctx.graph;
    const resolved = this.#resolved;
    const resolveGoal = (id: GoalId): Resolution => {
      let resolution = resolved.get(id);
      if (!resolution) {
        resolution = resolve(graph, id);
        resolved.set(id, resolution);
      }
      return resolution;
    };
    const commit = (entries: Entry[], writes: Write[] = [], expectedHeads?: Map<GoalId, Hash | null>) =>
      this.#commit(entries, writes, expectedHeads, resolveGoal, graph);
    return {
      ...this.#ctx,
      graph,
      resolve: resolveGoal,
      recordsFor: async (id) => {
        const ids = [id, ...graph.governed(id).map((g) => g.id)];
        const chains = await Promise.all(ids.map((goal) => this.records(goal)));
        return chains.flat().sort((a, b) => a.at.localeCompare(b.at));
      },
      record: async (entry) => (await commit([entry]))[0]!,
      commit,
    };
  }

  read(goal: GoalId): Promise<View> {
    return read(this.#snapshot(), goal);
  }

  check(submission: Submission<Change>): Promise<Preview> {
    return check(this.#snapshot(), submission);
  }

  submit(submission: Submission<Change>): Promise<Outcome> {
    return submit(this.#snapshot(), this.#queue, submission);
  }

  // ---- around them

  due(): Promise<Due> {
    return due(this.#snapshot());
  }

  claimNext(request: ClaimNextRequest): Promise<ClaimNextResult> {
    return claimNext(this.#snapshot(), request);
  }

  claim(request: ClaimRequest): Promise<Claimed | Held> {
    return claim(this.#snapshot(), request);
  }

  checkpoint(request: CheckpointRequest): Promise<Record> {
    return checkpoint(this.#snapshot(), request);
  }

  release(request: ReleaseRequest): Promise<boolean> {
    return release(this.#snapshot(), request);
  }

  observe(observation: Observation): Promise<Record> {
    return observe(this.#snapshot(), observation);
  }

  judge(request: JudgmentRequest): Promise<Record> {
    return judge(this.#snapshot(), request);
  }

  // ---- what the records make possible

  /**
   * A goal's own chain, verified: every link, every actor signature and every
   * engine co-signature, against the trust ring. Nothing read from the store
   * is believed until it passes. A verified chain is kept, and when its tip
   * moves only the new records are read and verified, as an extension of it.
   */
  async records(goal: GoalId): Promise<Record[]> {
    return [...(await this.#history(goal)).records];
  }

  async #history(goal: GoalId): Promise<History> {
    return this.#reads.run([goal], async () => {
      const { store, trust } = this.#ctx;
      const head = await store.recordHead(goal);
      const known = this.#chains.get(goal) ?? new History();
      if (known.head === head) return known;
      const stored = known.head === null ? await store.records(goal) : await store.records(goal, known.head);
      const fresh = stored.map((record, i) => {
        try {
          const copy = immutableRecord(record);
          if (copy.goal !== goal) throw new Error(`record belongs to ${copy.goal}`);
          return copy;
        } catch (error) {
          throw new ChainError(goal, known.records.length + i, (error as Error).message);
        }
      });
      if (!fresh.length) {
        throw new ChainError(goal, known.records.length, `the verified tip ${known.head ? short(known.head) : "(empty)"} is gone or the chain is missing`);
      }
      const result = verifyChain(fresh, trust.verify, known.head);
      if (!result.ok) throw new ChainError(goal, known.records.length + result.at, result.reason);
      for (const record of fresh) known.append(record);
      known.head = recordHash(fresh.at(-1)!);
      this.#chains.set(goal, known);
      return known;
    });
  }

  /** A goal's chain plus those of every workspace it governs, in time order. */
  async recordsFor(goal: GoalId): Promise<Record[]> {
    const ids = [goal, ...this.#ctx.graph.governed(goal).map((g) => g.id)];
    const chains = await Promise.all(ids.map((id) => this.records(id)));
    return chains.flat().sort((a, b) => a.at.localeCompare(b.at));
  }

  async series(goal: GoalId, measure: string, options?: SeriesOptions): Promise<Point[]> {
    const current = this.#ctx.graph.get(goal, "series").measure;
    const select = options?.judge === undefined && current?.kind === "quantity" && current.from === measure
      ? { version: current.version, unit: current.unit, ...options }
      : options;
    return series(await this.recordsFor(goal), measure, select);
  }

  signals(goal: GoalId): Promise<Signals> {
    return signals(this.#snapshot(), goal);
  }

  // ---- the one way to write

  async #record(entry: Entry): Promise<Record> {
    return (await this.#commit([entry], []))[0]!;
  }

  /**
   * Sign and co-sign every record against the chain tips of this moment, then
   * hand the store one write holding them and every other update. The store
   * applies all or none. If only chains could have moved, try again from the
   * new tips. With explicit decision-time chain tips or a workspace land,
   * the caller must retry its whole decision, so the Contention is theirs.
   */
  async #commit(entries: Entry[], writes: Write[], expectedHeads?: Map<GoalId, Hash | null>, resolveGoal = (id: GoalId) => this.resolve(id), graph = this.#ctx.graph): Promise<Record[]> {
    const { store, signer, trust, now } = this.#ctx;
    const attempts = expectedHeads || writes.some((w) => w.op === "land") ? 1 : 3;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const records: Record[] = [];
      const appends: Write[] = [];
      for (const { body, actor, inputs } of entries) {
        if (expectedHeads && !expectedHeads.has(body.goal)) throw new Error(`missing expected chain head for ${body.goal}`);
        const prev = expectedHeads ? expectedHeads.get(body.goal)! : await store.recordHead(body.goal);
        const context = resolveContext(graph, body.goal);
        const unsigned: Unsigned = { ...body, ...(context ? { context } : {}), prev, at: now().toISOString(), engine: signer.id, lock: body.lock ?? resolveGoal(body.goal).lock };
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
