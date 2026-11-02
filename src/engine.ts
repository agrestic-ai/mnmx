/**
 * The engine is headless. It keeps goals, evidence and history, and decides what
 * may land. It does not run agents or choose what to work on: harnesses do,
 * through `read`, `check` and `submit`. Everything else here is what those
 * three need, or what the records make possible afterwards.
 */
import type { Hash } from "./hash.ts";
import type { Goal, GoalId } from "./goal.ts";
import { GoalGraph } from "./graph.ts";
import { lockfile, type Lockfile } from "./lock.ts";
import { recordHash, sign, type Record, type Unsigned } from "./record.ts";
import { loosenings, resolve, type Resolution } from "./resolve.ts";
import { KeyRing, type Signer, type Verify } from "./signing.ts";
import { Contention, type Store } from "./store/store.ts";
import { Queue } from "./queue.ts";
import type { Context, RecordBody } from "./context.ts";
import { checkpoint, claim, release, type CheckpointRequest, type ClaimRequest, type Claimed, type Held, type ReleaseRequest } from "./claim.ts";
import { check, observe, submit, type Observation, type Outcome, type Preview, type Submission } from "./submit.ts";
import { due, read, type View } from "./read.ts";
import { series, type Point, type SeriesOptions } from "./series.ts";
import { signals, type Signals } from "./signals.ts";
import { judge, type JudgmentRequest } from "./judge.ts";

export type EngineOptions<Change> = {
  /** The goals in force. A change to goal files applies only after `reload`. */
  goals: Iterable<Goal>;
  store: Store<Change>;
  /** The engine's own identity; it co-signs every record it appends. */
  signer: Signer;
  /** Whom to trust: actors' and runners' public keys. */
  trust: KeyRing | Verify;
  now?: () => Date;
};

export class Engine<Change = unknown> {
  readonly #resolved = new Map<GoalId, Resolution>();
  readonly #queue = new Queue();
  readonly #ctx: Context<Change>;

  constructor(options: EngineOptions<Change>) {
    this.#ctx = {
      graph: new GoalGraph(options.goals),
      store: options.store,
      signer: options.signer,
      verify: options.trust instanceof KeyRing ? options.trust.verify : options.trust,
      now: options.now ?? (() => new Date()),
      resolve: (id) => this.resolve(id),
      recordsFor: (id) => this.recordsFor(id),
      record: (body, actor) => this.#record(body, actor),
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

  due(): ReturnType<typeof due> {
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

  /** A goal's own chain. */
  records(goal: GoalId): Promise<Record[]> {
    return this.#ctx.store.records(goal);
  }

  /** A goal's chain plus those of every workspace it governs, in time order. */
  async recordsFor(goal: GoalId): Promise<Record[]> {
    const graph = this.#ctx.graph;
    const ids = new Set<GoalId>([goal]);
    const stack = [goal];
    while (stack.length) for (const g of graph.governs(stack.pop()!)) if (!ids.has(g.id)) (ids.add(g.id), stack.push(g.id));
    const chains = await Promise.all([...ids].map((id) => this.#ctx.store.records(id)));
    return chains.flat().sort((a, b) => a.at.localeCompare(b.at));
  }

  async series(goal: GoalId, measure: string, options?: SeriesOptions): Promise<Point[]> {
    return series(await this.recordsFor(goal), measure, options);
  }

  signals(goal: GoalId): Promise<Signals> {
    return signals(this.#ctx, goal);
  }

  // ---- the one way to write

  async #record(body: RecordBody, actor: Signer): Promise<{ record: Record; hash: Hash }> {
    const { store, signer, verify, now } = this.#ctx;
    for (let attempt = 0; attempt < 3; attempt++) {
      const prev = await store.recordHead(body.goal);
      const unsigned: Unsigned = { ...body, prev, at: now().toISOString(), lock: body.lock ?? this.resolve(body.goal).lock };
      const record = sign(unsigned, actor, signer);
      const hash = recordHash(record);
      if (!verify(actor.id, hash, record.signature)) throw new Error(`no trusted key for ${actor.id}`);
      try {
        await store.append(body.goal, record);
        return { record, hash };
      } catch (e) {
        if (!(e instanceof Contention)) throw e;
      }
    }
    throw new Contention(`record chain for ${body.goal} kept moving`);
  }
}
