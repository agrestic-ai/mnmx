import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "graph",
  statement: "Goals form a graph with two kinds of edge, and resolution along it builds each goal's obligations by one law: holds only tighten.",
  hold: { max: 1 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    edges: "serves points up and answers why: feedback flows along it. governs points down and answers where: obligations flow along it.",
    policy: "A policy package is an ordinary goal that governs others. An edge is accepted when it appears in the goal files in force; there is no further handshake.",
    acyclic: "Each edge kind must be acyclic on its own: self-links and longer serves cycles or governs cycles are rejected with the involved goals named. Oppositely directed edges of different kinds are not by themselves a cycle in either relation.",
    resolution: "Resolution follows accepted governs edges transitively, root first, to build a goal's obligations; the submitter never chooses which apply.",
    "same-measure": "Two bounds merge to the stricter only when they are the same measure (definition, version, unit); otherwise both stand.",
    "choice-fixed": "A check's choice is fixed by the governing goal unless marked open. A governed goal that declares a looser threshold or a different choice than one it inherits is a resolution error naming both goals, unless the inherited bound is marked open; thresholds and choices alike can be open.",
    conflicts: "Conflicts (incompatible choices, unsatisfiable bounds) fail loudly and stop resolution until an owner settles them.",
    authority: "Authority follows imposition: only the owner of the goal that imposed a bound can loosen it; open is that owner delegating in advance.",
    lockfile: "The resolved obligations and their hash go in a lockfile, agrestic.lock. Loosening is detected mechanically by diffing resolved rules.",
  },
  serves: ["policy.as.goals", "goal.loops"],
});
