import type {Goal} from "./goal.ts";
import {GoalGraph} from "./graph.ts";

export type ProjectGoalLayer = {project: string; outcome?: string; goals: readonly Goal[]};
export type ProjectLineageEntry = {project: string; outcome?: string; goalIds: string[]};

/** Compose preloaded definitions in order from the oldest ancestor to the receiving project. */
export function composeProjectGoals(layers: readonly ProjectGoalLayer[]) {
  if (!layers.length) throw Error("Expected at least one project");
  const definitions = new Map<string, Goal>();
  const owners = new Map<string, string>();
  const projects = new Set<string>();
  const lineage: ProjectLineageEntry[] = [];
  let active = true;
  for (const {project, outcome, goals} of layers) {
    if (projects.has(project)) throw Error("Project appears twice in its lineage: " + project);
    projects.add(project);
    if (!goals.length) throw Error(project + ": expected at least one local goal");
    const namedOutcome = goals.find(g => g.id === outcome);
    if ((lineage.length || outcome !== undefined) && !namedOutcome) {
      throw Error(project + ": outcome must name a local goal");
    }
    if (namedOutcome) active &&= namedOutcome.state === "active";
    lineage.push({project, ...(outcome !== undefined ? {outcome} : {}), goalIds:goals.map(g => g.id)});
    for (const g of goals) {
      const prior = owners.get(g.id);
      if (prior !== undefined) throw Error(`Goal "${g.id}" is defined twice in the project lineage (${prior}, ${project})`);
      owners.set(g.id, project);
      definitions.set(g.id, {...g, serves:[...g.serves], governedBy:[...g.governedBy]});
    }
  }

  type Edge = "serves" | "governedBy" | "context";
  function reaches(from: string, to: string, edge: Edge) {
    const pending = [from], seen = new Set<string>();
    while (pending.length) {
      const id = pending.pop()!;
      if (id === to) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      const goal = definitions.get(id);
      if (edge === "context") {
        if (goal?.context?.parent) pending.push(goal.context.parent);
      } else if (goal) {
        pending.push(...goal[edge]);
      }
    }
    return false;
  }
  function add(from: Goal, to: string, edge: Exclude<Edge, "context">) {
    if (!reaches(from.id, to, edge) && !reaches(to, from.id, edge)) from[edge].push(to);
  }
  function adoptPolicies(g: Goal, policies: string[], policyIds: Set<string>) {
    for (const policy of policies) {
      if (reaches(policy, g.id, "governedBy")) {
        throw Error(`${g.id}: ancestor policy ${policy} cannot be governed by a child it applies to`);
      }
    }
    // Resolve wider policies before local goals tighten or adopt them.
    g.governedBy = [...policies, ...g.governedBy.filter(id => !policyIds.has(id))];
  }
  function attachContext(g: Goal, parent: string) {
    if (reaches(g.id, parent, "context")) return;
    const project = owners.get(g.id);
    const seen = new Set<string>();
    let anchor = g;
    while (anchor.context?.parent && owners.get(anchor.context.parent) === project && !seen.has(anchor.id)) {
      seen.add(anchor.id);
      anchor = definitions.get(anchor.context.parent)!;
    }
    if (!anchor.context?.parent && !reaches(parent, anchor.id, "context")) anchor.context = {...anchor.context, parent};
  }

  const inheritedHolds: string[] = [];
  const inheritedHoldIds = new Set<string>();
  let ancestorOutcome: string | undefined;
  let ancestorContext: string | undefined;
  for (const [index, layer] of lineage.entries()) {
    const local = layer.goalIds.map(id => definitions.get(id)!);
    if (index > 0) {
      const outcome = definitions.get(layer.outcome!)!;
      if (ancestorOutcome) add(outcome, ancestorOutcome, "serves");
      if (ancestorContext) attachContext(outcome, ancestorContext);
      for (const g of local) {
        adoptPolicies(g, inheritedHolds, inheritedHoldIds);
        if (g === outcome) continue;
        add(g, outcome.id, "serves");
        if (outcome.context) attachContext(g, outcome.id);
      }
      if (ancestorContext) for (const g of local) {
        if (!reaches(g.id, ancestorContext, "context")) {
          throw Error(`${g.id}: project context must inherit from ancestor outcome ${ancestorContext}`);
        }
      }
    }
    for (const g of local) if (g.hold) {
      inheritedHolds.push(g.id);
      inheritedHoldIds.add(g.id);
    }
    if (layer.outcome !== undefined) {
      ancestorOutcome = layer.outcome;
      if (definitions.get(layer.outcome)?.context) ancestorContext = layer.outcome;
    }
  }

  const graph = new GoalGraph(definitions.values());
  const direction = lineage.slice(0, -1).flatMap(({project, goalIds}) =>
    goalIds.map(id => ({project, goal:graph.get(id)})));
  return {graph, goals:graph.all(), lineage, active, direction};
}
