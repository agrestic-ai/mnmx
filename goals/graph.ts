import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "graph",
  statement: "Goals form a graph with two kinds of edge, and resolution along it builds each goal's obligations by one law: holds only tighten.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    edges: "serves points up and answers why: feedback flows along it. governs points down and answers where: obligations flow along it.",
    policy: "A policy package is an ordinary goal that governs others, and its holds reach every goal below it. An edge is accepted when it appears in the goal files in force; there is no further handshake.",
    acyclic: "Each edge kind must be acyclic on its own: self-links and longer serves cycles or governs cycles are rejected with the involved goals named, and so is an edge to a goal that does not exist. Oppositely directed edges of different kinds are not by themselves a cycle in either relation.",
    resolution: "Resolution follows accepted governs edges transitively, root first, to build a goal's obligations; the submitter never chooses which apply.",
    "same-measure": "Two bounds merge to the stricter only when they are the same measure (definition, version, unit); otherwise both stand.",
    "choice-fixed": "A check's choice is fixed by the governing goal unless marked open: a governed goal that declares a different choice than one it inherits is a resolution error naming both goals.",
    authority: "Authority follows imposition: a governed goal that declares a looser threshold than one it inherits is a resolution error naming both goals, unless the imposing goal marked the bound open, which is its owner loosening in advance.",
    conflicts: "Conflicts (incompatible choices, unsatisfiable bounds) fail loudly and stop resolution until an owner settles them.",
    lockfile: "The resolved obligations of every workspace goal and their hash go in a lockfile, agrestic.lock; the hash is stable while nothing changes and moves when a bound does, and a loosening is found by diffing the resolved rules of two goal sets.",
  },
  serves: ["policy.as.goals", "goal.loops"],
});
