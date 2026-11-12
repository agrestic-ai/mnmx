import { resolveContext } from "./goal-context.ts";
/**
 * Resolution builds a goal's obligations by following accepted governs edges,
 * root first. The submitter never chooses which apply.
 *
 *   1. Thresholds tighten.   Same measure → the stricter bound stands.
 *   2. Choices are fixed.    The governing goal's choice stands unless `open`.
 *   3. Conflicts fail loudly. Nothing resolves until an owner settles it.
 *   4. Authority follows imposition. Only the imposer can loosen; `open` is
 *      that owner delegating in advance.
 */
import { hashOf, type Hash } from "./hash.ts";
import {
  immutablePolicy,
  isChoice,
  isJudgment,
  isThreshold,
  measureKey,
  type Bound,
  type Goal,
  type GoalId,
  type Measure,
  type MeasureKey,
  type Threshold,
} from "./goal.ts";
import type { GoalGraph } from "./graph.ts";

export type Obligation = {
  protectedBy?: GoalId[];
  measure: MeasureKey;
  /** The goal whose authority the bound carries; only its owner can loosen it. */
  imposedBy: GoalId;
  /** Goals that tightened the bound within the imposer's authority. */
  tightenedBy: GoalId[];
  /** The goal whose bound is in effect: the one a block is named after. */
  boundBy: GoalId;
  /** When `open` delegated a choice, the goal that delegated it. */
  delegatedBy?: GoalId;
  bound: Bound;
  open: boolean;
  /** The definition used to evaluate: identical across every goal sharing the key. */
  definition: Measure;
};

export type Resolution = {
  goal: GoalId;
  /** Governors root first, then the goal itself. */
  chain: GoalId[];
  obligations: Obligation[];
  /** Hash of adopted measure obligations; lifecycle and dependency readiness are separate gates. */
  lock: Hash;
};

export type Conflict = { measure: MeasureKey; between: [GoalId, GoalId]; reason: string };

export class ResolutionError extends Error {
  override name = "ResolutionError";
  readonly goal: GoalId;
  readonly conflicts: Conflict[];
  constructor(goal: GoalId, conflicts: Conflict[]) {
    super(
      `cannot resolve "${goal}":\n` +
        conflicts.map((c) => `  ${c.measure}: ${c.reason} (${c.between.join(" vs ")})`).join("\n"),
    );
    this.goal = goal;
    this.conflicts = conflicts;
  }
}

export function resolve(graph: GoalGraph, goalId: GoalId): Resolution { return resolveInternal(graph, goalId, false); }

/** Policy packages are imported independently of their organizational context. */
export function resolvePolicy(graph: GoalGraph, goalId: GoalId): Resolution { return resolveInternal(graph, goalId, true); }

function resolveInternal(graph: GoalGraph, goalId: GoalId, policyOnly: boolean): Resolution {
  const self = graph.get(goalId);
  const chain = [...graph.governors(goalId), self];
  const obligations = new Map<MeasureKey, Obligation>();
  const conflicts: Conflict[] = [];

  for (const g of chain) {
    if (!g.hold || !g.measure) continue;
    const key = measureKey(g.measure);
    if (isJudgment(g.measure.from)) {
      conflicts.push({ measure: key, between: [g.id, g.id], reason: "only mechanical measures gate; a judgment cannot" });
      continue;
    }
    const existing = obligations.get(key);
    if (!existing) {
      obligations.set(key, {
        measure: key,
        imposedBy: g.id,
        tightenedBy: [],
        boundBy: g.id,
        bound: g.hold,
        open: g.hold.open === true,
        definition: g.measure,
      });
      continue;
    }
    const merged = merge(existing, g);
    if ("reason" in merged) conflicts.push({ measure: key, between: [existing.imposedBy, g.id], reason: merged.reason });
    else obligations.set(key, merged);
  }

  if (conflicts.length) throw new ResolutionError(goalId, conflicts);

  if (!policyOnly) {
    const floors = new Map<MeasureKey, Obligation>();
    for (const adoption of resolveContext(graph, goalId)?.obligations ?? []) {
      for (const floor of resolvePolicy(graph, adoption.goal).obligations) {
        const previous = floors.get(floor.measure);
        let authority = floor;
        let bound = { ...floor.bound, open: false };
        if (previous) {
          if (isThreshold(previous.bound) && isThreshold(bound)) {
            const combined = tighten(previous.bound, bound);
            authority = combined.changed
              ? { ...previous, boundBy: floor.boundBy, tightenedBy: [...new Set([...previous.tightenedBy, floor.boundBy])] }
              : previous;
            bound = { ...combined.bound, open: false };
            if (isThreshold(bound) && bound.min !== undefined && bound.max !== undefined && bound.min > bound.max) throw new ResolutionError(goalId, [{ measure: floor.measure, between: [previous.boundBy, floor.boundBy], reason: 'incompatible protected bounds' }]);
          } else if (hashOf(previous.bound) !== hashOf(bound)) throw new ResolutionError(goalId, [{ measure: floor.measure, between: [previous.boundBy, floor.boundBy], reason: 'incompatible protected choices' }]);
        }
        floors.set(floor.measure, { ...authority, bound, open: false, protectedBy: [...new Set([...(previous?.protectedBy ?? []), adoption.imposedBy])].sort() });
      }
    }
    for (const floor of floors.values()) {
      const existing = obligations.get(floor.measure);
      if (!existing) { obligations.set(floor.measure, floor); continue; }
      const merged = merge(floor, { ...self, id: existing.boundBy, hold: existing.bound });
      if ("reason" in merged) throw new ResolutionError(goalId, [{ measure: floor.measure, between: [floor.boundBy, existing.boundBy], reason: merged.reason }]);
      obligations.set(floor.measure, { ...merged, open: false, protectedBy: floor.protectedBy! });
    }
  }
  const list = [...obligations.values()];
  return immutablePolicy({ goal: goalId, chain: chain.map((g) => g.id), obligations: list, lock: lockHash(self, chain, list) });
}

/** A governed goal meeting an inherited bound on the same measure. */
function merge(inherited: Obligation, g: Goal): Obligation | { reason: string } {
  const bound = g.hold!;
  const open = bound.open === true;

  if (isThreshold(inherited.bound) && isThreshold(bound)) {
    const result = tighten(inherited.bound, bound);
    if (result.loosens && !inherited.open) {
      return { reason: `cannot loosen a bound imposed by ${inherited.imposedBy}; only its owner can, or it must be marked open` };
    }
    const next = result.loosens ? bound : result.bound;
    if (next.min !== undefined && next.max !== undefined && next.min > next.max) {
      return { reason: `no value satisfies min ${next.min} and max ${next.max}` };
    }
    if (result.loosens) return { ...inherited, imposedBy: g.id, delegatedBy: inherited.imposedBy, tightenedBy: [], boundBy: g.id, bound: next, open };
    if (!result.changed) return inherited;
    return { ...inherited, tightenedBy: [...inherited.tightenedBy, g.id], boundBy: g.id, bound: next };
  }

  if (isChoice(inherited.bound) && isChoice(bound)) {
    if (hashOf(inherited.bound.choice) === hashOf(bound.choice)) return inherited;
    if (!inherited.open) return { reason: `choice is fixed by ${inherited.imposedBy}` };
    return { ...inherited, imposedBy: g.id, delegatedBy: inherited.imposedBy, boundBy: g.id, bound, open };
  }

  if (!isThreshold(inherited.bound) && !isChoice(inherited.bound) && !isThreshold(bound) && !isChoice(bound)) {
    return inherited; // two requirements for the same approval are one requirement
  }

  return { reason: "bounds of different shapes on the same measure" };
}

function tighten(a: Threshold, b: Threshold): { bound: Threshold; changed: boolean; loosens: boolean } {
  const min = max2(a.min, b.min);
  const max = min2(a.max, b.max);
  const bound: Threshold = {};
  if (min !== undefined) bound.min = min;
  if (max !== undefined) bound.max = max;
  if (a.open) bound.open = true;
  const loosens = (b.min !== undefined && a.min !== undefined && b.min < a.min) || (b.max !== undefined && a.max !== undefined && b.max > a.max);
  const changed = bound.min !== a.min || bound.max !== a.max;
  return { bound, changed, loosens };
}

const max2 = (x?: number, y?: number) => (x === undefined ? y : y === undefined ? x : Math.max(x, y));
const min2 = (x?: number, y?: number) => (x === undefined ? y : y === undefined ? x : Math.min(x, y));

/** What goes in the lock: the adopted revisions and every bound that decides a verdict. */
function lockHash(self: Goal, chain: Goal[], obligations: Obligation[]): Hash {
  return hashOf({
    goal: self.id,
    adopted: chain.flatMap((g) => g.governedBy),
    obligations: obligations.map(serializeObligation),
  });
}

export type SerializedObligation = {
  protectedBy?: GoalId[];
  measure: MeasureKey;
  imposedBy: GoalId;
  tightenedBy: GoalId[];
  boundBy: GoalId;
  delegatedBy?: GoalId;
  bound: Bound;
  open: boolean;
  kind: Measure["kind"];
};

export function serializeObligation(o: Obligation): SerializedObligation {
  const out: SerializedObligation = {
    measure: o.measure,
    imposedBy: o.imposedBy,
    tightenedBy: o.tightenedBy,
    boundBy: o.boundBy,
    bound: o.bound,
    open: o.open,
    kind: o.definition.kind,
  };
  if (o.delegatedBy) out.delegatedBy = o.delegatedBy;
  if (o.protectedBy?.length) out.protectedBy = o.protectedBy;
  return out;
}

/** Rules as resolved: a resolution, or a lockfile's entry for one goal. */
type Rules = { obligations: ReadonlyArray<{ measure: MeasureKey; bound: Bound; protectedBy?: GoalId[] }> };

/**
 * Steering is a diff of resolved rules: what `head` loosens of `base`, as
 * thresholds relaxed, choices opened and obligations dropped.
 */
export function loosenings(base: Rules, head: Rules): Array<{ measure: MeasureKey; from: Bound; to: Bound | null }> {
  const out: Array<{ measure: MeasureKey; from: Bound; to: Bound | null }> = [];
  const after = new Map(head.obligations.map((o) => [o.measure, o]));
  for (const before of base.obligations) {
    const now = after.get(before.measure);
    if (!now) {
      out.push({ measure: before.measure, from: before.bound, to: null });
      continue;
    }
    // Removing the last protector restores break-glass authority even if the
    // numerical bound is unchanged. That is a policy loosening too.
    if (before.protectedBy?.length && !now.protectedBy?.length) {
      out.push({ measure: before.measure, from: before.bound, to: now.bound });
      continue;
    }
    if (isThreshold(before.bound) && isThreshold(now.bound)) {
      // These are complete resolved rules, not a child's partial tightening.
      // An omitted endpoint therefore removes a restriction.
      if ((before.bound.min !== undefined && (now.bound.min === undefined || now.bound.min < before.bound.min)) ||
          (before.bound.max !== undefined && (now.bound.max === undefined || now.bound.max > before.bound.max)) ||
          (!before.bound.open && now.bound.open)) {
        out.push({ measure: before.measure, from: before.bound, to: now.bound });
      }
    } else if (isChoice(before.bound) && isChoice(now.bound)) {
      if (!before.bound.open && now.bound.open) out.push({ measure: before.measure, from: before.bound, to: now.bound });
    }
  }
  return out;
}
