/**
 * The fundamental unit. A principle, a constraint, an objective, a policy
 * package and a project are all goals that fill in different fields. Whether a
 * goal can block work must be obvious at a glance, so `hold` comes first and
 * loud everywhere a goal is shown.
 */
import type { Actor } from "./signing.ts";

export type GoalId = string;
export type Verdict = "pass" | "fail" | "unknown";

// ---------------------------------------------------------------- measures

/** A quantity returns a number; bounds are thresholds, and it gets a series. */
export type Quantity<I = any> = {
  kind: "quantity";
  /** The attested input it reads, e.g. "artifact:coverage.changed". */
  from: string;
  version: number;
  unit: string;
  value: (input: I) => number;
  /** Declared noise band, until enough re-measurements exist to measure it. */
  noise?: number;
};

/** A check returns pass/fail with a reason; its bound is a fixed choice. */
export type Check<I = any, C = any> = {
  kind: "check";
  from: string;
  version: number;
  check: (input: I, choice: C) => boolean | { pass: boolean; reason?: string };
};

/**
 * A named person's approval is mechanical: an authorized person's attestation
 * exists for this exact change. So a required sign-off can gate.
 */
export type Approval = {
  kind: "approval";
  from: string;
  version: number;
  by: Actor[];
};

export type Measure = Quantity | Check | Approval;

/** Measures as written in a goal file: the kind is inferred from the fields. */
export type MeasureSpec =
  | Omit<Quantity, "kind">
  | Omit<Check, "kind">
  | Omit<Approval, "kind">
  | Measure;

export function measure(spec: MeasureSpec): Measure {
  if ("kind" in spec) return spec;
  if ("value" in spec) return { kind: "quantity", ...spec };
  if ("check" in spec) return { kind: "check", ...spec };
  if ("by" in spec) return { kind: "approval", ...spec };
  throw new GoalError("a measure needs `value` (quantity), `check` (check) or `by` (approval)");
}

export const approval = (by: Actor[], from = `approval:${by.join(",")}`): Approval => ({
  kind: "approval",
  from,
  version: 1,
  by,
});

/**
 * Two bounds merge only when they are the same measure: definition, version,
 * unit and scope. The key is that identity.
 */
export type MeasureKey = string;
export function measureKey(m: Measure): MeasureKey {
  const unit = m.kind === "quantity" ? ` ${m.unit}` : "";
  return `${m.from}@${m.version}${unit}`;
}

// ------------------------------------------------------------------ bounds

/** A threshold on a quantity. `open` lets governed goals loosen it. */
export type Threshold = { min?: number; max?: number; open?: boolean };
/** A fixed choice for a check (an allowlist, a logger). `open` delegates it. */
export type Choice<C = unknown> = { choice: C; open?: boolean };
/** An approval has nothing to tune; the bound is just "required". */
export type Required = { open?: boolean };

export type Bound = Threshold | Choice | Required;

export const isThreshold = (b: Bound): b is Threshold => "min" in b || "max" in b;
export const isChoice = (b: Bound): b is Choice => "choice" in b;

// -------------------------------------------------------------- lifecycle

export type Lifecycle = "active" | "waiting" | "blocked" | "finished" | "stopped";

/** When to look again: a time, an event, or new evidence. */
export type Review = { at: string } | { on: string } | { evidence: string };

export const needsReview = (state: Lifecycle): boolean =>
  state === "active" || state === "waiting" || state === "blocked";

// ------------------------------------------------------------------ judge

/** A reusable evaluator, defined once and imported by any number of goals. */
export type Judge = {
  kind: "agent";
  id: string;
  model: string;
  prompt: string;
};

/** What success means for one goal; the prompt is a rubric file path. */
export type Criteria = {
  prompt: string;
  scale: Record<number, string>;
};

export function agent(spec: Omit<Judge, "kind">): Judge {
  if (!spec.id?.trim() || spec.id.includes("@") || spec.id.startsWith("op:")) {
    throw new GoalError("a judge needs an id without @ or the reserved op: prefix");
  }
  if (!spec.model?.trim() || !spec.prompt?.trim()) throw new GoalError("a judge needs a model and prompt");
  return { kind: "agent", ...spec };
}

// ------------------------------------------------------------------- goal

/** A reference to a governing goal, pinned to an exact revision once adopted. */
export type GoalRef = { goal: GoalId; rev?: string };

export type GoalSpec = {
  id: GoalId;
  statement: string;
  /** The accountable owner: a person, or a role with a named decision process. */
  owner: Actor;
  /** Why this goal exists: the goals it is in service of. Feedback flows up. */
  serves?: GoalId[];
  /**
   * Adoption. The `governs` edge points down from a policy to the goals it
   * constrains, but it is written here, on the governed side, because adopting
   * a policy is the governed goal's owner's decision. Obligations flow down.
   */
  governedBy?: Array<GoalId | GoalRef>;
  /** Hold: gates every submit it governs. `true` for an approval. */
  hold?: Bound | true;
  /** Achieve: tracked over time; where the ratchet heads. */
  target?: number;
  measure?: MeasureSpec;
  /** Aspire: judged; guides review and ranking. */
  judge?: Judge;
  criteria?: Criteria;
  /** A git repo where this goal's work lands. */
  workspace?: string;
  state?: Lifecycle;
  nextReview?: Review;
  /** Set on the achieve-goal a break-glass override creates. */
  repairs?: string;
};

export type Goal = {
  id: GoalId;
  statement: string;
  owner: Actor;
  serves: GoalId[];
  governedBy: GoalRef[];
  hold?: Bound;
  target?: number;
  measure?: Measure;
  judge?: Judge;
  criteria?: Criteria;
  workspace?: string;
  state: Lifecycle;
  nextReview?: Review;
  repairs?: string;
};

export class GoalError extends Error {
  override name = "GoalError";
}

/**
 * Goal ids and claim scopes become git ref components (refs/records/<goal>,
 * refs/claims/<goal>/<scope>), so each is exactly one component, with no
 * slash: "team" and "team/checkout" would otherwise be a ref and a directory
 * of the same name, which git cannot hold together.
 */
export function refSafe(what: string, value: string): string {
  const bad = /[\s~^:?*[\\/\x00-\x1f\x7f]|\.\.|@\{|^[.-]|\.$|\.lock$/.test(value);
  if (!value || bad) throw new GoalError(`${what} "${value}" is not a valid git ref component`);
  return value;
}

/** Define a goal. Validation here is what makes "can it block?" decidable from the file alone. */
export function goal(spec: GoalSpec): Goal {
  const fail: (msg: string) => never = (msg) => {
    throw new GoalError(`goal "${spec.id}": ${msg}`);
  };
  if (!spec.id?.trim()) throw new GoalError("a goal needs an id");
  refSafe("goal id", spec.id);
  if (!spec.statement?.trim()) fail("a goal needs a statement of what should be true");
  if (!spec.owner?.trim()) fail("every live goal has one accountable owner");

  const m = spec.measure === undefined ? undefined : measure(spec.measure);
  const hold = spec.hold === true ? {} : spec.hold;

  if (hold !== undefined) {
    if (!m) fail("a hold needs a mechanical measure; a judge cannot gate");
    if (m.kind === "quantity" && !isThreshold(hold)) fail("a hold on a quantity needs `min` or `max`");
    if (m.kind === "check" && !isChoice(hold)) fail("a hold on a check needs a `choice`");
    if (isThreshold(hold) && hold.min !== undefined && hold.max !== undefined && hold.min > hold.max) {
      fail(`no value satisfies min ${hold.min} > max ${hold.max}`);
    }
  }
  if (spec.target !== undefined && m?.kind !== "quantity") fail("a target needs a quantity to track");

  if (spec.judge) {
    agent(spec.judge);
    if (!spec.criteria?.prompt?.trim() || !Object.keys(spec.criteria.scale).length) {
      fail("a judged goal needs criteria with a rubric prompt and nonempty scale");
    }
    for (const [score, label] of Object.entries(spec.criteria!.scale)) {
      if (!Number.isFinite(Number(score)) || String(Number(score)) !== score || !label.trim()) {
        fail("criteria need finite numeric scores with nonempty labels");
      }
    }
  } else if (spec.criteria) fail("criteria need a judge");

  const state = spec.state ?? "active";
  if (needsReview(state) && !spec.nextReview) fail(`a ${state} goal needs a next review`);

  const governedBy = (spec.governedBy ?? []).map((g) => (typeof g === "string" ? { goal: g } : g));

  const out: Goal = {
    id: spec.id,
    statement: spec.statement,
    owner: spec.owner,
    serves: spec.serves ?? [],
    governedBy,
    state,
  };
  if (hold !== undefined) out.hold = hold;
  if (spec.target !== undefined) out.target = spec.target;
  if (m) out.measure = m;
  if (spec.judge) out.judge = spec.judge;
  if (spec.criteria) out.criteria = spec.criteria;
  if (spec.workspace) out.workspace = spec.workspace;
  if (spec.nextReview) out.nextReview = spec.nextReview;
  if (spec.repairs) out.repairs = spec.repairs;
  return out;
}

// ------------------------------------------------------------------ facets

export type Facet = "hold" | "achieve" | "aspire";

/** Which facets a goal carries, hold first. */
export function facets(g: Goal): Facet[] {
  const out: Facet[] = [];
  if (g.hold) out.push("hold");
  if (g.target !== undefined || g.repairs) out.push("achieve");
  if (g.judge) out.push("aspire");
  return out;
}

/** One line, as the CLI shows it: the hold leads, loudly. */
export function describe(g: Goal): string {
  const parts: string[] = [];
  if (g.hold) parts.push(`HOLD ${describeBound(g.hold)}`);
  if (g.target !== undefined) parts.push(`target ${g.target}${g.measure?.kind === "quantity" ? g.measure.unit : ""}`);
  if (g.repairs) parts.push(`repairs ${g.repairs.slice(0, 12)}`);
  if (g.judge) parts.push(`judged by ${g.judge.id}`);
  return `${g.id} [${g.state}] ${parts.join(" · ") || "statement only"} — ${g.statement}`;
}

export function describeBound(b: Bound): string {
  const open = b.open ? " (open)" : "";
  if (isChoice(b)) return `choice ${JSON.stringify(b.choice)}${open}`;
  if (isThreshold(b)) {
    const parts: string[] = [];
    if (b.min !== undefined) parts.push(`min ${b.min}`);
    if (b.max !== undefined) parts.push(`max ${b.max}`);
    return parts.join(" ") + open;
  }
  return `required${open}`;
}
