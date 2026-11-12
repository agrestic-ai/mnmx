/**
 * Dependencies authorize new work using the goal definitions in force. They
 * neither measure an artifact nor change a goal's declared lifecycle. The same
 * snapshot explains readiness, gates claims and submits, and records the decision.
 */
import type { GoalId, Lifecycle } from "./goal.ts";
import type { GoalGraph } from "./graph.ts";

export type DependencyStatus = { goal: GoalId; state: Lifecycle };
export type DependencyReadiness = {
  satisfied: boolean;
  prerequisites: DependencyStatus[];
};

export function dependencyReadiness(graph: GoalGraph, id: GoalId): DependencyReadiness {
  const prerequisites = graph.dependencies(id)
    .map((g) => ({ goal: g.id, state: g.state }))
    // Compare exact ids, not locale collation: distinct Unicode refs can collate
    // equally, and signed evidence must not depend on locale or declaration order.
    .sort((a, b) => a.goal < b.goal ? -1 : a.goal > b.goal ? 1 : 0);
  return { satisfied: prerequisites.every((p) => p.state === "finished"), prerequisites };
}

export function dependencyBlocks(id: GoalId, readiness: DependencyReadiness): string[] {
  return readiness.prerequisites.filter((p) => p.state !== "finished")
    .map((p) => `${id}: prerequisite ${p.goal} is ${p.state}; requires finished`);
}

/** Omit metadata for goals without dependencies, preserving their record shape. */
export function dependencyEvidence(readiness: DependencyReadiness): { dependencies?: DependencyStatus[] } {
  return readiness.prerequisites.length ? { dependencies: readiness.prerequisites } : {};
}
