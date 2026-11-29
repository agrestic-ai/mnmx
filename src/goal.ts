import type {Applicability} from "./applicability.ts";
import { validateContext, type GoalContext } from "./goal-context.ts";
/**
 * The fundamental unit. A principle, a constraint, an objective, a policy
 * package and a project are all goals that fill in different fields. Whether a
 * goal can block work must be obvious at a glance, so `hold` comes first and
 * loud everywhere a goal is shown.
 */
import { short } from "./hash.ts";
import { isPerson, type Actor } from "./signing.ts";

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

/**
 * A goal's own acceptance entries, counted until a passing test demonstrates
 * each: a quantity, so a goal can hold on how many remain and aim at none. A
 * trusted runner attests, per goal, which entries passing tests name; `goal`
 * builds the measure, since only it knows the entries.
 */
export type DemonstratedSpec = { demonstrated: true };
export const demonstrated: DemonstratedSpec = { demonstrated: true };

/** The input a runner attests for one goal: `{ demonstrated: entryIds }`. */
export const acceptanceInput = (goal: GoalId): string => `artifact:acceptance.${goal}`;

/** Measures as written in a goal file: the kind is inferred from the fields. */
export type QuantitySpec<I = any> = Omit<Quantity<I>, "kind">;
export type CheckSpec<I = any, C = any> = Omit<Check<I, C>, "kind">;
export type ApprovalSpec = Omit<Approval, "kind">;
export type MeasureSpec = QuantitySpec | CheckSpec | ApprovalSpec | DemonstratedSpec | Measure;

/**
 * Judgment evidence keeps its provenance at the input boundary: a measure
 * reading from these namespaces is a judgment however it computes, so it
 * cannot gate.
 */
export const isJudgment = (from: string): boolean => /^(judgment|judge):/.test(from);

export function measure(spec: MeasureSpec): Measure {
  if ("kind" in spec) return spec;
  if ("value" in spec) return { kind: "quantity", ...spec };
  if ("check" in spec) return { kind: "check", ...spec };
  if ("by" in spec) return { kind: "approval", ...spec };
  if ("demonstrated" in spec) throw new GoalError("a demonstrated measure is built by `goal`, which knows the entries");
  throw new GoalError("a measure needs `value` (quantity), `check` (check) or `by` (approval)");
}

function demonstratedMeasure(goal: GoalId, entries: string[]): Quantity<{ demonstrated: string[] }> {
  return {
    kind: "quantity",
    from: acceptanceInput(goal),
    version: 1,
    unit: "undemonstrated",
    noise: 0, // a count of named tests: re-measuring an unchanged state gives the same answer
    value: (input) => entries.filter((e) => !input.demonstrated.includes(e)).length,
  };
}

export const approval = (by: Actor[], from = `approval:${by.join(",")}`): Approval => ({
  kind: "approval",
  from,
  version: 1,
  by,
});

/**
 * A measure's identity: the input it reads, its version and, for a quantity,
 * its unit. Results carry it as fields, so a series selects on them directly.
 */
export type MeasureId = { from: string; version: number; unit?: string };

export function measureId(m: Measure): MeasureId {
  return m.kind === "quantity" ? { from: m.from, version: m.version, unit: m.unit } : { from: m.from, version: m.version };
}

/**
 * Two bounds merge only when they are the same measure: definition, version,
 * unit and scope. The key is that identity, written out for maps and messages.
 */
export type MeasureKey = string;
export function measureKey(m: Measure | MeasureId): MeasureKey {
  const id = "kind" in m ? measureId(m) : m;
  return `${id.from}@${id.version}${id.unit !== undefined ? ` ${id.unit}` : ""}`;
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

/** Completion is a dependency authority, so malformed states must fail at ingestion. */
export function validateLifecycle(id: GoalId, state: unknown): asserts state is Lifecycle {
  if (typeof state !== "string" || !["active", "waiting", "blocked", "finished", "stopped"].includes(state)) {
    throw new GoalError(`goal "${id}": lifecycle state must be active, waiting, blocked, finished or stopped`);
  }
}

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
  if (!spec.id?.trim() || spec.id.includes("@") || isPerson(spec.id)) {
    throw new GoalError("a judge needs an id without @ or the reserved op: prefix");
  }
  if (!spec.model?.trim() || !spec.prompt?.trim()) throw new GoalError("a judge needs a model and prompt");
  return { kind: "agent", ...spec };
}

// ------------------------------------------------------------------- goal

/** The bound a measure can carry: a threshold on a quantity, the check's own choice, or "required" for an approval. */
export type HoldFor<M> = M extends { value: unknown } | DemonstratedSpec
  ? Threshold
  : M extends { check: (input: any, choice: infer C) => unknown }
    ? Choice<C>
    : M extends { by: unknown }
      ? Required | true
      : never;

/** A target is a number on a quantity's scale; nothing else is tracked. */
export type TargetFor<M> = M extends { value: unknown } | DemonstratedSpec ? number : never;

/**
 * An owner answers for a goal: a person, or a team or role that decides by a
 * process of its own. An agent, a runner or an engine cannot.
 */
const OWNER = /^(op|team|role):\S+$/;

/** Acceptance entry ids are lowercase words joined by hyphens, so `goal#entry` names one entry unambiguously. */
const ENTRY_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type About = {
  id: GoalId;
  /** What should be true, in a sentence or two. */
  statement: string;
  /**
   * What the statement means in particular, keyed by a stable id: each entry
   * one condition that a reviewer, a judge or a rebuilder can check on its
   * own. They gate only through a hold on the `demonstrated` measure.
   */
  acceptance?: { [entry: string]: string };
  /** Exact job metadata required for each routed acceptance entry. */
  applicability?: Applicability;
  /** A question for investigating the gap between this goal and the project. */
  critique?: string;
  /** The accountable owner: a person (op:), or a team or role (team:, role:) with a decision process of its own. */
  owner: Actor;
  /** Why this goal exists: the goals it is in service of. Feedback flows up. */
  serves?: GoalId[];
  /**
   * Adoption. The `governs` edge points down from a policy to the goals it
   * constrains, but it is written here, on the governed side, because adopting
   * a policy is the governed goal's owner's decision. Obligations flow down.
   */
  governedBy?: GoalId[];
  /** Prerequisites that must be finished before this goal can claim or land work. */
  dependsOn?: GoalId[];
  context?: GoalContext;
  /** A git repo where this goal's work lands. */
  workspace?: string;
  state?: Lifecycle;
  nextReview?: Review;
  /** Set on the achieve-goal a break-glass override creates. */
  repairs?: string;
};

/**
 * The facets, typed against each other: a hold matches its measure's kind (and
 * a check's choice type), a target needs a quantity, and a judge comes with
 * the criteria it is asked to apply. A goal file that mixes them does not
 * typecheck; `goal` refuses it at runtime as well, for files that are not.
 */
type Facets<M> = {
  measure?: M;
  /** Hold: gates every submit it governs. `true` for an approval. */
  hold?: HoldFor<M>;
  /** Achieve: tracked over time; where the ratchet heads. */
  target?: TargetFor<M>;
} & (
  | {
      /** Aspire: judged; guides review and ranking. */
      judge: Judge;
      criteria: Criteria;
    }
  | { judge?: undefined; criteria?: undefined }
);

export type GoalSpec<M extends MeasureSpec = never> = About & Facets<M>;

/** Fields a set of goals shares, such as one owner and one review date. */
export type GoalDefaults = Partial<Pick<About, "owner" | "nextReview" | "state">>;

/** A goal spec whose defaulted fields may be left out. */
export type DefaultedSpec<M extends MeasureSpec, D extends GoalDefaults> = Omit<About, keyof D> &
  Partial<Pick<About, keyof D & keyof About>> &
  Facets<M>;

export type Goal = {
  id: GoalId;
  statement: string;
  acceptance: { [entry: string]: string };
  applicability?: Applicability;
  critique?: string;
  owner: Actor;
  serves: GoalId[];
  governedBy: GoalId[];
  /** Omitted by older callers; equivalent to no prerequisites. */
  dependsOn?: GoalId[];
  context?: GoalContext;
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

export function validateCritique(id: GoalId, value: unknown): void {
  if (value !== undefined && (typeof value !== "string" || !value.trim())) {
    throw new GoalError(`goal "${id}": critique must be a nonempty question or instruction`);
  }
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

/** Validate at definition and graph ingestion, including goals built without `goal()`. */
export function validateDependencies(id: GoalId, value: unknown): asserts value is GoalId[] | undefined {
  if (value === undefined) return;
  if (!Array.isArray(value)) throw new GoalError(`goal "${id}": dependsOn must be an array of goal ids`);
  const seen = new Set<string>();
  for (const dependency of value) {
    if (typeof dependency !== "string") throw new GoalError(`goal "${id}": dependsOn must contain goal ids`);
    refSafe(`goal "${id}" prerequisite`, dependency);
    if (seen.has(dependency)) throw new GoalError(`goal "${id}": dependsOn names goal "${dependency}" twice`);
    seen.add(dependency);
  }
}

/**
 * Define a goal. Validation here is what makes "can it block?" decidable from
 * the file alone: every hold it accepts is mechanical and satisfiable. The
 * hold is typed from the measure, so annotate a measure callback's input
 * (`value: (c: { lines: number }) => c.lines`) for the measure to be read.
 */
export function goal<M extends MeasureSpec = never>(spec: GoalSpec<M>): Goal {
  return define(spec as GoalSpec<MeasureSpec>);
}

/**
 * A `goal` for a set of goals that share fields, so each file states only what
 * is its own. A goal's own value wins over the default.
 *
 *   import { goal as base } from "@mnmx/engine";
 *   export const goal = base.with({ owner: "op:ana", nextReview: { at: "2026-12-01T00:00:00Z" } });
 */
goal.with = <D extends GoalDefaults>(defaults: D) =>
  <M extends MeasureSpec = never>(spec: DefaultedSpec<M, D>): Goal =>
    define({ ...defaults, ...spec } as unknown as GoalSpec<MeasureSpec>);

function define(spec: GoalSpec<MeasureSpec>): Goal {
  const fail: (msg: string) => never = (msg) => {
    throw new GoalError(`goal "${spec.id}": ${msg}`);
  };
  if (!spec.id?.trim()) throw new GoalError("a goal needs an id");
  refSafe("goal id", spec.id);
  if (!spec.statement?.trim()) fail("a goal needs a statement of what should be true");
  if (!spec.owner?.trim()) fail("every live goal has one accountable owner");
  if (!OWNER.test(spec.owner)) fail(`owner "${spec.owner}" is not a person (op:), a team (team:) or a role (role:), so it cannot be accountable`);
  const acceptance = spec.acceptance ?? {};
  validateCritique(spec.id, spec.critique);
  const entries = Object.keys(acceptance);
  const texts = Object.values(acceptance);
  for (const e of entries) if (!ENTRY_ID.test(e)) fail(`acceptance entry id "${e}" is not lowercase words joined by hyphens`);
  if (texts.some((a) => typeof a !== "string" || !a.trim())) fail("acceptance entries are nonempty statements");
  if (new Set(texts).size !== texts.length) fail("an acceptance entry is listed twice");
  const serves = spec.serves ?? [];
  const governedBy = spec.governedBy ?? [];
  validateDependencies(spec.id, spec.dependsOn);
  validateContext(spec.id, spec.context);
  const dependsOn = spec.dependsOn ?? [];
  if (new Set(serves).size !== serves.length) fail("serves names a goal twice");
  if (new Set(governedBy).size !== governedBy.length) fail("governedBy names a goal twice");

  let m: Measure | undefined;
  if (spec.measure !== undefined && "demonstrated" in spec.measure) {
    if (!entries.length) fail("a demonstrated measure counts acceptance entries, and there are none");
    m = demonstratedMeasure(spec.id, entries);
  } else if (spec.measure !== undefined) m = measure(spec.measure);
  const hold: Bound | undefined = spec.hold === true ? {} : spec.hold;

  if (hold !== undefined) {
    if (!m) fail("a hold needs a mechanical measure; a judge cannot gate");
    if (isJudgment(m.from)) fail(`${m.from} is judgment evidence; only mechanical measures gate`);
    if (m.kind === "quantity" && !isThreshold(hold)) fail("a hold on a quantity needs `min` or `max`");
    if (m.kind === "check" && !isChoice(hold)) fail("a hold on a check needs a `choice`");
    if (m.kind === "approval" && (isThreshold(hold) || isChoice(hold))) fail("an approval's hold is `true`; there is nothing to tune");
    if (isThreshold(hold)) {
      for (const b of [hold.min, hold.max]) if (b !== undefined && !Number.isFinite(b)) fail(`bound ${b} is not a finite number`);
      if (hold.min !== undefined && hold.max !== undefined && hold.min > hold.max) fail(`no value satisfies min ${hold.min} > max ${hold.max}`);
    }
  }
  if (spec.target !== undefined) {
    if (m?.kind !== "quantity") fail("a target needs a quantity to track");
    if (!Number.isFinite(spec.target)) fail(`target ${spec.target} is not a finite number`);
  }

  if (spec.judge) {
    agent(spec.judge);
    if (!spec.criteria?.prompt?.trim() || !Object.keys(spec.criteria.scale).length) {
      fail("a judged goal needs criteria with a rubric prompt and nonempty scale");
    }
    for (const [score, label] of Object.entries(spec.criteria.scale)) {
      if (!Number.isFinite(Number(score)) || String(Number(score)) !== score || !label.trim()) {
        fail("criteria need finite numeric scores with nonempty labels");
      }
    }
  } else if (spec.criteria) fail("criteria need a judge");

  const state = spec.state === undefined ? "active" : spec.state;
  validateLifecycle(spec.id, state);
  if (needsReview(state) && !spec.nextReview) fail(`a ${state} goal needs a next review`);
  if (spec.nextReview) {
    const r = spec.nextReview;
    if ("at" in r && !Number.isFinite(Date.parse(r.at))) fail(`next review at "${r.at}" is not a timestamp`);
    if ("on" in r && !r.on?.trim()) fail("a next review on an event names the event");
    if ("evidence" in r && !r.evidence?.trim()) fail("a next review on evidence names the evidence");
  }

  const out: Goal = {
    id: spec.id,
    statement: spec.statement,
    acceptance: { ...acceptance },
    owner: spec.owner,
    serves: [...serves],
    governedBy: [...governedBy],
    dependsOn: [...dependsOn],
    state,
  };
  if (hold !== undefined) out.hold = hold;
  if (spec.critique !== undefined) out.critique = spec.critique;
  if (spec.target !== undefined) out.target = spec.target;
  if (m) out.measure = m;
  if (spec.judge) out.judge = spec.judge;
  if (spec.criteria) out.criteria = spec.criteria;
  if (spec.workspace) out.workspace = spec.workspace;
  if (spec.nextReview) out.nextReview = spec.nextReview;
  if (spec.repairs) out.repairs = spec.repairs;
  if (spec.applicability !== undefined) {
    if (!spec.applicability || typeof spec.applicability !== "object" || Array.isArray(spec.applicability)) fail("expected criterion applicability rules");
    for (const [entry, rule] of Object.entries(spec.applicability)) {
      if (!Object.hasOwn(acceptance, entry) || !rule || typeof rule !== "object" || Array.isArray(rule) ||
          Object.values(rule).some(v => typeof v !== "string")) fail("invalid applicability rule for " + entry);
    }
    out.applicability = immutablePolicy(spec.applicability);
  }
  if (spec.context) out.context = immutablePolicy(spec.context);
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

/** One line, as read returns it and a harness shows it: the hold leads, loudly. */
export function describe(g: Goal): string {
  const parts: string[] = [];
  if (g.hold) parts.push(`HOLD ${describeBound(g.hold)}`);
  if (g.target !== undefined) parts.push(`target ${g.target}${g.measure?.kind === "quantity" ? unitSuffix(g.measure.unit) : ""}`);
  if (g.repairs) parts.push(`repairs ${short(g.repairs)}`);
  if (g.judge) parts.push(`judged by ${g.judge.id}`);
  return `${g.id} [${g.state}] ${parts.join(" · ") || "statement only"} — ${g.statement}`;
}

/** "95%" but "0 undemonstrated": only a symbol hugs its number. */
const unitSuffix = (unit: string) => (/^\w/.test(unit) ? ` ${unit}` : unit);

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

/**
 * Detach policy data before retaining it. Policy values are primitives, arrays
 * and plain data objects. Callbacks are trusted code and retained by identity:
 * their captured state must remain stable until reload. Exotic mutable values
 * (Map, Date, class instances), accessors and cycles are not policy data.
 * This never freezes an object supplied by the caller.
 */
export function immutablePolicy<T>(value: T): T {
  const ancestors = new Set<object>();
  const copy = (item: unknown): unknown => {
    if (item === null || typeof item !== "object") return item;
    if (ancestors.has(item)) throw new GoalError("policy data cannot contain cycles");
    const proto = Object.getPrototypeOf(item);
    if (!Array.isArray(item) && proto !== Object.prototype && proto !== null) {
      throw new GoalError("policy data must use plain objects and arrays");
    }
    if (Object.getOwnPropertySymbols(item).length) throw new GoalError("policy data cannot contain symbol keys");
    ancestors.add(item);
    const out: any = Array.isArray(item) ? new Array(item.length) : Object.create(proto);
    for (const key of Object.getOwnPropertyNames(item)) {
      if (Array.isArray(item) && key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(item, key)!;
      if (!("value" in descriptor)) throw new GoalError("policy data cannot contain accessors; use plain data properties");
      if (!descriptor.enumerable) throw new GoalError("policy data properties must be enumerable; use plain data objects");
      Object.defineProperty(out, key, { value: copy(descriptor.value), enumerable: true, writable: true, configurable: true });
    }
    ancestors.delete(item);
    return Object.freeze(out);
  };
  return copy(value) as T;
}
