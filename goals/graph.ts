import { demonstratedGoal } from "./define.ts";

export default demonstratedGoal({
  id: "graph",
  statement: "Goals form a graph with four relationships for purpose, policy, prerequisites and organizational context; policy resolution builds each goal's obligations by one law: holds only tighten.",
  acceptance: {
    "subprojects": "A project can adopt its parent's direction and add a local outcome. The effective goals retain their owners, acceptance entries and project of origin. A child worker reviews its own deliverable against that direction. Its queue and lifecycle are local: finishing a deliverable retires its work while the department and sibling projects can continue. A user can inspect the project tree and trace a deliverable back to its ancestors.",
    context: "Goals may inherit organizational context from one parent. Ordered scoped priority groups guide work without imposing descendant targets. Only matching explicit grants permit group adjustments or redelegation; replacement goals must contribute through serves. Context references, scopes, cycles, duplicates and owner mismatches are validated before adoption. Invalid reloads preserve the old definitions.",
    edges: "serves points up and answers why: feedback flows along it. governs points down and answers where: obligations flow along it. dependsOn points to prerequisites and answers what must finish first; it carries neither obligations nor feedback. Graph dependencies and dependents queries return direct prerequisite and reverse links.",
    policy: "A policy package is an ordinary goal that governs others, and its holds reach every goal below it. An edge is accepted when it appears in the goal files in force; there is no further handshake.",
    acyclic: "Each edge kind must be acyclic on its own: self-links and longer serves, governs or dependsOn cycles are rejected with the involved goals named, and so is an edge to a goal that does not exist. Oppositely directed edges of different kinds are not by themselves a cycle in either relation. Validation handles long dependency chains without exhausting the call stack. A failed graph reload leaves the previous graph in force.",
    "dependency-readiness": "All explicit prerequisites must have loaded state finished; stopped does not count. Readiness reports prerequisites ordered by exact goal-id UTF-16 code units, independent of locale and declaration order, and no prerequisites is satisfied. It checks only direct prerequisites: a finished intermediate goal speaks for its completed work even if an indirect prerequisite is reopened. Readiness uses the loaded graph without history scans and changes with reload. Dependency edits do not affect measure obligations, certification locks or the hold-only loosenings diff.",
    resolution: "Resolution follows accepted governs edges transitively, root first, to build a goal's obligations; the submitter never chooses which apply.",
    "same-measure": "Two bounds merge to the stricter only when they are the same measure (definition, version, unit); otherwise both stand.",
    "choice-fixed": "A check's choice is fixed by the governing goal unless marked open: a governed goal that declares a different choice than one it inherits is a resolution error naming both goals.",
    authority: "Authority follows imposition: a governed goal that declares a looser threshold than one it inherits is a resolution error naming both goals, unless the imposing goal marked the bound open, which is its owner loosening in advance.",
    conflicts: "Conflicts (incompatible choices, unsatisfiable bounds) fail loudly and stop resolution until an owner settles them.",
    lockfile: "The resolved obligations of every workspace goal and their hash go in a lockfile, mnmx.lock; the hash is stable while nothing changes and moves when a bound does, and a loosening is found by diffing the resolved rules of two goal sets.",
  },
  serves: ["policy.as.goals", "goal.loops"],
});
