import { validateContext, resolveContext } from "./goal-context.ts";
import { resolve } from "./resolve.ts";
/**
 * Goals form a graph with four kinds of edge: purpose, policy, ordering and organizational context.
 *
 *   serves  — points up, answers "why". Feedback and rollups travel along it.
 *   governs — points down, answers "where". Inheritance travels along it.
 *   dependsOn — points to prerequisites, answers "what must finish first".
 *   context.parent — points to the accountable context parent.
 *
 * Files write the governs edge from the governed side (`governedBy`), because
 * adoption is the governed owner's decision; the graph presents both directions.
 */
import { immutablePolicy, validateCritique, validateDependencies, validateLifecycle, GoalError, type Goal, type GoalId } from "./goal.ts";

export class GoalGraph {
  readonly #goals = new Map<GoalId, Goal>();
  readonly #servedBy = new Map<GoalId, Goal[]>();
  readonly #governs = new Map<GoalId, Goal[]>();
  readonly #dependents = new Map<GoalId, Goal[]>();

  constructor(goals: Iterable<Goal>) {
    for (const g of goals) {
      if (this.#goals.has(g.id)) throw new GoalError(`goal "${g.id}" is defined twice`);
      this.#goals.set(g.id, immutablePolicy(g));
    }
    for (const g of this.#goals.values()) {
      validateLifecycle(g.id, g.state);
      validateCritique(g.id, g.critique);
      validateContext(g.id, g.context);
      validateDependencies(g.id, g.dependsOn);
      for (const up of g.serves) push(this.#servedBy, this.get(up, `${g.id} serves`).id, g);
      for (const up of g.governedBy) push(this.#governs, this.get(up, `${g.id} governedBy`).id, g);
      for (const prerequisite of g.dependsOn ?? []) push(this.#dependents, this.get(prerequisite, `${g.id} dependsOn`).id, g);
    }
    this.#acyclic("governs", (g) => g.governedBy);
    this.#acyclic("serves", (g) => g.serves);
    this.#acyclic("dependsOn", (g) => g.dependsOn ?? []);
    this.#acyclic("context", (g) => g.context?.parent ? [g.context.parent] : []);
    for (const g of this.#goals.values()) if (g.context) { resolveContext(this, g.id); resolve(this, g.id); }
    Object.freeze(this);
  }

  /** Each edge kind is acyclic on its own; a cycle names the goals on it. */
  #acyclic(kind: "serves" | "governs" | "dependsOn" | "context", next: (g: Goal) => GoalId[]): void {
    const done = new Set<GoalId>();
    const active = new Map<GoalId, number>();
    const stack: Array<{ id: GoalId; edges: GoalId[]; cursor: number }> = [];
    const enter = (g: Goal): void => {
      active.set(g.id, stack.length);
      stack.push({ id: g.id, edges: next(g), cursor: 0 });
    };
    // An explicit DFS stack handles long plans without recursion or copying
    // the entire path for each edge. The active index also names a cycle.
    for (const g of this.#goals.values()) {
      if (done.has(g.id)) continue;
      enter(g);
      while (stack.length) {
        const current = stack.at(-1)!;
        if (current.cursor === current.edges.length) {
          done.add(current.id);
          active.delete(current.id);
          stack.pop();
          continue;
        }
        const id = current.edges[current.cursor++]!;
        const at = active.get(id);
        if (at !== undefined) {
          throw new GoalError(`${kind} cycle: ${[...stack.slice(at).map((entry) => entry.id), id].join(" → ")}`);
        }
        if (!done.has(id)) enter(this.get(id));
      }
    }
  }

  contextParent(id: GoalId): Goal | undefined {
    const parent = this.get(id).context?.parent;
    return parent ? this.get(parent) : undefined;
  }

  contextChildren(id: GoalId): Goal[] {
    this.get(id);
    return this.all().filter(g => g.context?.parent === id);
  }

  all(): Goal[] {
    return [...this.#goals.values()];
  }

  has(id: GoalId): boolean {
    return this.#goals.has(id);
  }

  get(id: GoalId, context = "lookup"): Goal {
    const g = this.#goals.get(id);
    if (!g) throw new GoalError(`${context}: unknown goal "${id}"`);
    return g;
  }

  /** The goals this one exists for (up). */
  serves(id: GoalId): Goal[] {
    return this.get(id).serves.map((up) => this.get(up));
  }

  /** The goals that exist for this one (down the serves edges). */
  servedBy(id: GoalId): Goal[] {
    return [...(this.#servedBy.get(this.get(id).id) ?? [])];
  }

  /** The direct governors this goal has adopted. */
  governedBy(id: GoalId): Goal[] {
    return this.get(id).governedBy.map((up) => this.get(up));
  }

  /** The goals this one directly constrains. */
  governs(id: GoalId): Goal[] {
    return [...(this.#governs.get(this.get(id).id) ?? [])];
  }

  /** Direct prerequisites only; a finished goal speaks for its own completed work. */
  dependencies(id: GoalId): Goal[] {
    return (this.get(id).dependsOn ?? []).map((prerequisite) => this.get(prerequisite));
  }

  /** Goals that explicitly require this one to finish. */
  dependents(id: GoalId): Goal[] {
    return [...(this.#dependents.get(this.get(id).id) ?? [])];
  }

  /**
   * Every goal whose obligations reach this one, transitively, root first.
   * Root first is what makes "holds only tighten" a single forward pass. The
   * constructor has refused cycles, so the walk needs no guard of its own.
   */
  governors(id: GoalId): Goal[] {
    const order: Goal[] = [];
    const seen = new Set<GoalId>();
    const visit = (g: Goal) => {
      if (seen.has(g.id)) return;
      seen.add(g.id);
      for (const up of g.governedBy) visit(this.get(up));
      order.push(g);
    };
    for (const up of this.get(id).governedBy) visit(this.get(up));
    return order;
  }

  /** Every goal that serves this one, directly or transitively, in id order: where its feedback comes from. */
  below(id: GoalId): Goal[] {
    return this.#closure(id, (g) => this.servedBy(g));
  }

  /** Every goal this one constrains, directly or transitively, in id order: where its bounds are measured. */
  governed(id: GoalId): Goal[] {
    return this.#closure(id, (g) => this.governs(g));
  }

  #closure(id: GoalId, next: (id: GoalId) => Goal[]): Goal[] {
    const seen = new Map<GoalId, Goal>();
    const stack = [...next(id)];
    while (stack.length) {
      const g = stack.pop()!;
      if (seen.has(g.id)) continue;
      seen.set(g.id, g);
      stack.push(...next(g.id));
    }
    return [...seen.values()].sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Goals with a workspace: where work lands and holds apply. */
  workspaces(): Goal[] {
    return this.all().filter((g) => g.workspace !== undefined);
  }
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
