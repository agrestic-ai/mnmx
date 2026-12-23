import {explainCriteria, type JobMetadata} from "./applicability.ts";
import { resolveContext, type ResolvedGoalContext } from "./goal-context.ts";
/**
 * The only write path. `check` previews it; `submit` does it:
 *
 *   1. Resolve  the hold-goals governing the target (cached by lock hash).
 *   2. Measure  the candidate state (base + change) using attested inputs only.
 *   3. Land     through the merge queue, against the head it actually lands on.
 *
 * Land and record are one step. A rejection is recorded too. A change is
 * measured with the goals in force before it, so nothing can weaken its own
 * check and benefit in the same landing: the harness reloads goals afterwards.
 */
import { historyState } from "./history.ts";
import { dependencyReadiness, dependencyBlocks, dependencyEvidence, type DependencyReadiness } from "./dependencies.ts";
import { hashOf, short, type Hash } from "./hash.ts";
import { goal as defineGoal, GoalError, type Goal, type GoalId, type Review, type Verdict } from "./goal.ts";
import { Inputs, type Attestation, type InputProblem } from "./inputs.ts";
import { evaluateAll, explain, failing, overall, type Result } from "./measure.ts";
import type { Expectation, Override, Record } from "./record.ts";
import type { Resolution } from "./resolve.ts";
import { accountable, isPerson, type Actor, type Signer } from "./signing.ts";
import { Contention, MergeConflict, type ClaimLock, type Write } from "./store/store.ts";
import { authority } from "./claim.ts";
import { hours, past, type Context, type Entry } from "./context.ts";
import type { Queue } from "./queue.ts";

export type Submission<Change> = {
  /** Repeating a request id returns the recorded result; a retried hook never lands twice. */
  requestId: string;
  /** One goal, or several sharing a workspace: checked against the union of their holds. */
  goal: GoalId | GoalId[];
  base: Hash;
  change: Change;
  job?: JobMetadata;
  actor: Signer;
  onBehalfOf?: Actor;
  serves?: GoalId[];
  why: string;
  inputs?: Attestation[];
  /** The claim this work completes; released when it lands. */
  scope?: string;
  /** Acquisition returned by claim-next. Required to complete a queue item. */
  claimToken?: string;
  /** Break-glass: a named person lands despite exactly these failing holds. */
  override?: { holds: GoalId[]; reason: string; expires?: string };
  /** Landing is not success: when should the outcome be observable? */
  expect?: Expectation;
  nextReview?: Review;
};

function routedCriteria(g: Goal, job: JobMetadata | undefined) {
  if (job === undefined) return {};
  const included = explainCriteria(g, job).filter(c => c.included);
  return {job, criteria:included.map(c => c.id), criterionStatements:Object.fromEntries(included.map(c => [c.id,c.statement]))};
}

export type Preview = {
  criteria?: ReturnType<typeof explainCriteria>;
  contexts?: { [goal: GoalId]: ResolvedGoalContext };
  verdict: Verdict;
  /** Override eligibility for the measured request; absent when measurement did not run. */
  overrideEligibility?: { eligible: boolean; reasons: string[] };
  dependencies: { [goal: GoalId]: DependencyReadiness };
  head: Hash | null;
  candidate: Hash | null;
  results: Result[];
  /** Every block, named after the goal that imposed it. */
  blocks: string[];
  rejectedInputs: InputProblem[];
  locks: { [goal: GoalId]: Hash };
  /** Goals past an override's expiry, accepting only repairs. */
  frozen: GoalId[];
};

/**
 * The decision a submit returns, and whether this call wrote it. A repeated
 * request id answers from the chain and says so; a new one records a decision.
 * Either way the saved history is the same verified chain.
 */
export type Landed = { kind: "land" | "override"; head: Hash; records: Record[]; repair?: Goal; replayed?: boolean };
export type Rejected = { kind: "reject"; records: Record[]; reasons: string[]; replayed?: boolean };
export type Outcome = Landed | Rejected;
/** A decision as the chain holds it, before an outcome says whether this call wrote it. */
type Decision = Omit<Landed, "replayed"> | Omit<Rejected, "replayed">;

// ------------------------------------------------------------------ check

export async function check<C>(ctx: Context<C>, s: Submission<C>): Promise<Preview> {
  const goals = targets(ctx, s);
  await checkServes(ctx, goals, s);
  const head = await ctx.store.head(workspaceOf(goals));
  const { frozen, blocks: gated, dependencies } = await gates(ctx, goals, s);
  const contexts = Object.fromEntries(goals.flatMap(g => { const context = resolveContext(ctx.graph, g.id); return context ? [[g.id, context]] : []; }));
  const contextView = {...(Object.keys(contexts).length && { contexts }),
    ...(s.job !== undefined && {criteria:goals.flatMap(g => explainCriteria(g, s.job!))})};
  const locks = Object.fromEntries(goals.map((g) => [g.id, ctx.resolve(g.id).lock]));
  // Like submit, refuse ineligible work before trying to prepare its candidate.
  // Otherwise an unavailable base or failing preparation can hide the real block.
  if (gated.length) {
    accountable(s.actor.id, s.onBehalfOf, ctx.trust);
    return { ...contextView, verdict: "fail", head, candidate: null, results: [], blocks: gated, rejectedInputs: [], locks, frozen, dependencies };
  }
  const m = await measure(ctx, s, goals, head);
  if ("conflict" in m) {
    return { ...contextView, verdict: "fail", head, candidate: null, results: [], blocks: [m.conflict], rejectedInputs: [], locks, frozen, dependencies };
  }
  const blocks = failing(m.results).map(explain);
  const decision = overrideDecision(ctx, s, goals, m);
  return { ...contextView, verdict: m.verdict, overrideEligibility: { eligible: decision.kind === "allow", reasons: decision.reasons }, head, candidate: m.candidate, results: m.results, blocks, rejectedInputs: m.inputs.rejected, locks, frozen, dependencies };
}

// ----------------------------------------------------------------- submit

export async function submit<C>(ctx: Context<C>, queue: Queue, s: Submission<C>): Promise<Outcome> {
  const goals = targets(ctx, s);
  const ws = workspaceOf(goals);
  const ids = goals.map((g) => g.id);
  // Whether this call wrote the decision it returns. A retry answers from the
  // chain, and the saved history it reads is unchanged by answering.
  let replayed = false;

  const outcome = await queue.run([...ids, `workspace:${ws}`], async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      // Capture chain tips before reading any decision state. Even a no-op
      // candidate must lose its CAS when another engine records this request.
      const expectedHeads = new Map(await Promise.all(ids.map(async (id) => {
        const history = await ctx.history(id);
        return [id, history.head] as const;
      })));
      try {
        const prior = await priorOutcome(ctx, ids, s.requestId);
        if (prior) {
          if (prior.records.some(r => r.claimToken !== s.claimToken || (s.claimToken !== undefined && r.scope !== s.scope))) {
            throw new Error("submit request ID already used for a different claim");
          }
          replayed = true;
          return prior;
        }
        await checkServes(ctx, goals, s);
        // Each attempt is authorized afresh, inside the queue, before anything
        // moves. The claims it authorizes are released by their token in the
        // same write as the land, so a claim replaced since makes the write a
        // Contention rather than completing someone else's claim.
        const { blocks, claims, dependencies } = await gates(ctx, goals, s);
        if (blocks.length) return await reject(ctx, s, goals, null, blocks, expectedHeads, dependencies);

        const head = await ctx.store.head(ws);
        const m = await measure(ctx, s, goals, head);
        if ("conflict" in m) return await reject(ctx, s, goals, null, [m.conflict], expectedHeads, dependencies);

        const decision = overrideDecision(ctx, s, goals, m);
        if (decision.kind === "invalid") throw decision.error;
        if (decision.kind === "reject") return await reject(ctx, s, goals, m, decision.reasons, expectedHeads, dependencies);
        const override = decision.kind === "allow" ? decision.override : undefined;

        // Land and record are one step: the head, every target's record and the
        // claims this completes move in one store write, or nothing does.
        const review = s.nextReview ?? (s.expect ? { at: s.expect.observableBy } : undefined);
        const items = Object.fromEntries(claims.filter(c => c.body.queueItem).map(c => [c.body.goal, c.body.queueItem!]));
        const entries: Entry[] = m.perGoal.map((p) => ({
          body: {
            ...(override ? { kind: "override" as const, override } : { kind: "land" as const }),
            requestId: s.requestId,
            goal: p.goal.id,
            ...routedCriteria(p.goal,s.job),
            head: m.candidate,
            lock: p.resolution.lock,
            actor: s.actor.id,
            onBehalfOf: m.onBehalfOf,
            serves: s.serves ?? [],
            why: s.why,
            inputs: m.inputs.references(),
            results: p.results,
            ...dependencyEvidence(dependencies[p.goal.id]!),
            ...(s.scope ? { scope: s.scope } : {}),
            ...(Object.hasOwn(items, p.goal.id) && {queueItem: items[p.goal.id]!}),
            ...(s.claimToken !== undefined && {claimToken: s.claimToken}),
            ...(s.expect ? { expect: s.expect } : {}),
            ...(review ? { review } : {}),
          },
          actor: s.actor,
          inputs: m.inputs.all(),
        }));
        const writes: Write[] = [
          { op: "land", workspace: ws, candidate: m.candidate, expectHead: head },
          ...claims.map((c): Write => ({ op: "release", goal: c.body.goal, scope: c.body.scope, token: c.token })),
        ];

        const records = await ctx.commit(entries, writes, expectedHeads);
        return landedOutcome(records);
      } catch (e) {
        if (e instanceof Contention) {
          if (attempt < 2) continue;
          throw new Contention(`${ws} kept moving under submit ${s.requestId}: ${e.message}`);
        }
        throw e;
      }
    }
    throw new Contention(`${ws} kept moving under submit ${s.requestId}`);
  });
  return { ...outcome, replayed };
}

// ---------------------------------------------------------------- observe

export type Observation = {
  goal: GoalId;
  requestId: string;
  actor: Signer;
  onBehalfOf?: Actor;
  inputs?: Attestation[];
  why: string;
};

/**
 * Re-check the unchanged head. A tightened bound makes a head stale; observing
 * it against today's lock can clear that without inventing a change, and the
 * values measured feed the noise band.
 */
export async function observe<C>(ctx: Context<C>, o: Observation): Promise<Record> {
  const g = ctx.graph.get(o.goal, "observe");
  if (!g.workspace) throw new Error(`goal "${g.id}" has no workspace to observe`);
  const head = await ctx.store.head(g.workspace);
  if (!head) throw new Error(`workspace ${g.workspace} is empty`);
  const onBehalfOf = accountable(o.actor.id, o.onBehalfOf, ctx.trust);
  const resolution = ctx.resolve(g.id);
  const inputs = new Inputs(o.inputs ?? [], { subject: head, actor: o.actor.id, onBehalfOf, verify: ctx.trust.verify });
  return ctx.record({
    body: {
      kind: "observe",
      requestId: o.requestId,
      goal: g.id,
      head,
      lock: resolution.lock,
      actor: o.actor.id,
      onBehalfOf,
      serves: [g.id],
      why: o.why,
      inputs: inputs.references(),
      results: evaluateAll(resolution, inputs),
    },
    actor: o.actor,
    inputs: inputs.all(),
  });
}

// -------------------------------------------------------------- overrides

/** Overrides whose holds have not since been seen passing on a landed or observed head. */
export function openOverrides(records: Record[]): Array<{ record: Record; override: Override }> {
  return historyState(records).open;
}

export const expiredOverrides = (records: Record[], now: Date) =>
  openOverrides(records).filter((o) => past(o.override.expires, now));

/**
 * What gates a submit besides its measures, shared by check and submit. A goal
 * past an override's expiry accepts only repairs; a repair must pass every
 * hold, so it cannot break glass again; a submit naming a claim must hold it.
 */
async function gates<C>(ctx: Context<C>, goals: Goal[], s: Submission<C>): Promise<{ frozen: GoalId[]; blocks: string[]; claims: ClaimLock[]; dependencies: { [goal: GoalId]: DependencyReadiness } }> {
  const frozen: GoalId[] = [];
  const blocks: string[] = [];
  const dependencies = Object.fromEntries(goals.map((g) => [g.id, dependencyReadiness(ctx.graph, g.id)]));
  for (const g of goals) {
    blocks.push(...dependencyBlocks(g.id, dependencies[g.id]!));
    const expired = (await ctx.history(g.id)).open.filter((o) => past(o.override.expires, ctx.now()));
    if (!expired.length) continue;
    if (!expired.some((o) => s.serves?.includes(o.override.repair))) {
      frozen.push(g.id);
      blocks.push(`${g.id}: accepts only repairs until its expired override is resolved`);
    } else if (s.override) {
      blocks.push(`${g.id}: a repair must pass every hold; it cannot break glass again`);
    }
  }
  const claims = await claimAuthority(ctx, goals, s);
  blocks.push(...claims.blocks);
  return { frozen, blocks, claims: claims.held, dependencies };
}

/**
 * Rationale links point at real goals: one in force, or the repair goal of an
 * override on a target, which exists before the harness adopts it into the goal files.
 */
async function checkServes<C>(ctx: Context<C>, goals: Goal[], s: Submission<C>): Promise<void> {
  const unknown = (s.serves ?? []).filter((id) => !ctx.graph.has(id));
  if (!unknown.length) return;
  const histories = await Promise.all(goals.map((g) => ctx.history(g.id)));
  const bad = unknown.filter((id) => !histories.some((history) => history.repairs.has(id)));
  if (bad.length) throw new GoalError(`submit serves ${bad.map((id) => `"${id}"`).join(", ")}, which is neither a goal in force nor the repair goal of an override on its target`);
}

/** A submit naming a claim's scope completes that claim, so it must hold it, live, on every target. */
async function claimAuthority<C>(ctx: Context<C>, goals: Goal[], s: Submission<C>): Promise<{ held: ClaimLock[]; blocks: string[] }> {
  const out = { held: [] as ClaimLock[], blocks: [] as string[] };
  if (!s.scope) {
    if (s.claimToken !== undefined) out.blocks.push("claim token requires a scope");
    return out;
  }
  for (const g of goals) {
    const auth = await authority(ctx, g.id, s.scope, s.actor.id, s.claimToken);
    if ("reason" in auth) out.blocks.push(auth.reason);
    else out.held.push(auth.lock);
  }
  return out;
}

type OverrideDecision =
  | { kind: "unneeded"; reasons: string[] }
  | { kind: "reject"; reasons: string[] }
  | { kind: "invalid"; reasons: string[]; error: Error }
  | { kind: "allow"; reasons: string[]; override: Override };

/** Decide from the current measurement without writing or changing it. */
function overrideDecision<C>(ctx: Context<C>, s: Submission<C>, goals: Goal[], m: Measured): OverrideDecision {
  if (m.verdict === "pass") return { kind: "unneeded", reasons: ["measurement passed; no override is needed"] };
  if (!s.override) return { kind: "reject", reasons: failing(m.results).map(explain) };
  const protectedFailures = unique(m.perGoal.flatMap(p =>
    p.results.filter((r, index) => r.verdict !== "pass" && p.resolution.obligations[index]!.protectedBy?.length)));
  if (protectedFailures.length) return { kind: "reject", reasons: protectedFailures.map(r => `${r.goal}: protected context obligation cannot be overridden`) };
  try {
    return { kind: "allow", reasons: [], override: breakGlass(ctx, s, goals, m.results) };
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return { kind: "invalid", reasons: [error.message], error };
  }
}

/**
 * In an emergency a named person, never an agent, lands a failing change. The
 * override names exactly the holds it bypasses, expires (72 hours by default),
 * and creates an achieve-goal with a named owner to restore compliance.
 */
function breakGlass<C>(ctx: Context<C>, s: Submission<C>, goals: Goal[], results: Result[]): Override {
  const req = s.override!;
  if (!isPerson(s.actor.id)) throw new Error(`only a named person can break glass; ${s.actor.id} is not one`);
  const failingHolds = new Set(failing(results).map((r) => r.goal));
  const missing = [...failingHolds].filter((h) => !req.holds.includes(h));
  if (missing.length) throw new Error(`override must name every failing hold; missing ${missing.join(", ")}`);
  const extra = req.holds.filter((h) => !failingHolds.has(h));
  if (extra.length) throw new Error(`override names ${extra.join(", ")}, which is not failing`);

  const expires = req.expires ?? hours(72, ctx.now());
  const override = {
    holds: [...req.holds], reason: req.reason, expires,
    repair: `${goals[0]!.id}.repair.${short(hashOf(s.requestId))}`,
  };
  // Validate the derived goal before any landing or claim release is committed.
  repairGoal(override, s.actor.id, s.requestId);
  return override;
}

// -------------------------------------------------------------- measuring

type Measured = {
  onBehalfOf: Actor;
  candidate: Hash;
  inputs: Inputs;
  perGoal: Array<{ goal: Goal; resolution: Resolution; results: Result[] }>;
  results: Result[];
  verdict: Verdict;
};

async function measure<C>(ctx: Context<C>, s: Submission<C>, goals: Goal[], head: Hash | null): Promise<Measured | { conflict: string }> {
  const onBehalfOf = accountable(s.actor.id, s.onBehalfOf, ctx.trust);
  let candidate: Hash;
  try {
    candidate = await ctx.store.candidate(workspaceOf(goals), head, s.base, s.change);
  } catch (e) {
    if (e instanceof MergeConflict) return { conflict: e.message };
    throw e;
  }
  const inputs = new Inputs(s.inputs ?? [], { subject: candidate, actor: s.actor.id, onBehalfOf, verify: ctx.trust.verify });
  const perGoal = goals.map((goal) => {
    const resolution = ctx.resolve(goal.id);
    return { goal, resolution, results: evaluateAll(resolution, inputs) };
  });
  const results = unique(perGoal.flatMap((p) => p.results));
  return { onBehalfOf, candidate, inputs, perGoal, results, verdict: overall(results) };
}

/** The union of several goals' holds: the same obligation counted once. */
function unique(results: Result[]): Result[] {
  const seen = new Set<string>();
  return results.filter((r) => {
    const key = hashOf({ goal: r.goal, measure: r.measure, bound: r.bound });
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function targets<C>(ctx: Context<C>, s: Submission<C>): Goal[] {
  const ids = Array.isArray(s.goal) ? s.goal : [s.goal];
  if (!ids.length) throw new Error("a submit names at least one goal");
  const goals = ids.map((id) => ctx.graph.get(id, "submit"));
  for (const g of goals) {
    if (!g.workspace) throw new Error(`goal "${g.id}" has no workspace to land in`);
    if (g.state === "finished" || g.state === "stopped") throw new Error(`goal "${g.id}" is ${g.state}`);
  }
  const workspaces = new Set(goals.map((g) => g.workspace));
  if (workspaces.size > 1) throw new Error(`one submit lands in one workspace; got ${[...workspaces].join(", ")}`);
  return goals;
}

const workspaceOf = (goals: Goal[]): string => goals[0]!.workspace!;

/** A rejection is recorded too, on every target at once, with the inputs it read. */
async function reject<C>(ctx: Context<C>, s: Submission<C>, goals: Goal[], m: Measured | null, reasons: string[], expectedHeads: Map<GoalId, Hash | null>, dependencies: { [goal: GoalId]: DependencyReadiness }): Promise<Decision> {
  const onBehalfOf = m?.onBehalfOf ?? accountable(s.actor.id, s.onBehalfOf, ctx.trust);
  const entries: Entry[] = goals.map((g) => {
    const p = m?.perGoal.find((x) => x.goal.id === g.id);
    return {
      body: {
        kind: "reject",
        ...(s.claimToken !== undefined && {claimToken: s.claimToken, ...(s.scope && {scope: s.scope})}),
        requestId: s.requestId,
        goal: g.id,
        ...routedCriteria(g,s.job),
        lock: p?.resolution.lock ?? ctx.resolve(g.id).lock,
        actor: s.actor.id,
        onBehalfOf,
        serves: s.serves ?? [],
        why: s.why,
        inputs: m?.inputs.references() ?? [],
        results: p?.results ?? [],
        reasons,
        ...dependencyEvidence(dependencies[g.id]!),
      },
      actor: s.actor,
      inputs: m?.inputs.all() ?? [],
    };
  });
  return { kind: "reject", records: await ctx.commit(entries, [], expectedHeads), reasons };
}

/** A retried request returns what it already did. */
async function priorOutcome<C>(ctx: Context<C>, ids: GoalId[], requestId: string): Promise<Decision | null> {
  const records: Record[] = [];
  for (const id of ids) {
    const found = (await ctx.history(id)).outcomes.get(requestId);
    if (found) records.push(found);
  }
  const first = records[0];
  if (!first) return null;
  if (records.length !== ids.length) {
    throw new Contention(`submit ${requestId} has outcomes for only some requested targets; retry with its original target set`);
  }
  if (first.kind === "reject") return { kind: "reject", records, reasons: [...new Set(records.flatMap((r) => r.reasons ?? failing(r.results).map(explain)))] };
  return landedOutcome(records);
}

/** Reconstruct the complete result from signed fields, independent of current policy. */
function landedOutcome(records: Record[]): Decision {
  const first = records[0]!;
  const outcome: Omit<Landed, "replayed"> = { kind: first.kind as "land" | "override", head: first.head!, records };
  if (first.kind === "override") {
    outcome.repair = repairGoal(first.override!, first.actor, first.requestId);
  }
  return outcome;
}

/** The same derivation validates new overrides and reconstructs persisted ones. */
function repairGoal(override: Override, actor: Actor, requestId: string): Goal {
  return defineGoal({
    id: override.repair,
    statement: `Restore compliance with ${override.holds.join(", ")} after override: ${override.reason}`,
    owner: actor,
    serves: [...override.holds],
    state: "active",
    nextReview: { at: override.expires },
    repairs: requestId,
  });
}
