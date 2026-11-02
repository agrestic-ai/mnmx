/**
 * Goals form a graph with two kinds of edge, and keeping them apart is what
 * lets one node type carry both purpose and policy.
 *
 *   serves  — points up, answers "why". Feedback and rollups travel along it.
 *   governs — points down, answers "where". Inheritance travels along it.
 *
 * Files write the governs edge from the governed side (`governedBy`), because
 * adoption is the governed owner's decision; the graph presents both directions.
 */
import { GoalError, type Goal, type GoalId, type GoalRef } from "./goal.ts";

export class GoalGraph {
  readonly #goals = new Map<GoalId, Goal>();
  readonly #servedBy = new Map<GoalId, Goal[]>();
  readonly #governs = new Map<GoalId, Goal[]>();

  constructor(goals: Iterable<Goal>) {
    for (const g of goals) {
      if (this.#goals.has(g.id)) throw new GoalError(`goal "${g.id}" is defined twice`);
      this.#goals.set(g.id, g);
    }
    for (const g of this.#goals.values()) {
      for (const up of g.serves) push(this.#servedBy, this.get(up, `${g.id} serves`).id, g);
      for (const ref of g.governedBy) push(this.#governs, this.get(ref.goal, `${g.id} governedBy`).id, g);
    }
    this.#acyclic("governs", (g) => g.governedBy.map((ref) => ref.goal));
    this.#acyclic("serves", (g) => g.serves);
  }

  /** Each edge kind is acyclic on its own; a cycle names the goals on it. */
  #acyclic(kind: "serves" | "governs", next: (g: Goal) => GoalId[]): void {
    const done = new Set<GoalId>();
    const visit = (g: Goal, path: GoalId[]): void => {
      if (done.has(g.id)) return;
      const at = path.indexOf(g.id);
      if (at >= 0) throw new GoalError(`${kind} cycle: ${[...path.slice(at), g.id].join(" → ")}`);
      for (const id of next(g)) visit(this.get(id), [...path, g.id]);
      done.add(g.id);
    };
    for (const g of this.#goals.values()) visit(g, []);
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
    return this.#servedBy.get(this.get(id).id) ?? [];
  }

  /** The direct governors this goal has adopted, with their pinned revisions. */
  governedBy(id: GoalId): GoalRef[] {
    return this.get(id).governedBy;
  }

  /** The goals this one directly constrains. */
  governs(id: GoalId): Goal[] {
    return this.#governs.get(this.get(id).id) ?? [];
  }

  /**
   * Every goal whose obligations reach this one, transitively, root first.
   * Root first is what makes "holds only tighten" a single forward pass.
   */
  governors(id: GoalId): Goal[] {
    const order: Goal[] = [];
    const seen = new Set<GoalId>();
    const path = new Set<GoalId>();
    const visit = (g: Goal) => {
      if (seen.has(g.id)) return;
      if (path.has(g.id)) throw new GoalError(`governs cycle through "${g.id}"`);
      path.add(g.id);
      for (const ref of g.governedBy) visit(this.get(ref.goal));
      path.delete(g.id);
      seen.add(g.id);
      order.push(g);
    };
    const self = this.get(id);
    path.add(self.id);
    for (const ref of self.governedBy) visit(this.get(ref.goal));
    return order;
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
