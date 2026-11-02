import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "graph",
  statement:
    "Goals form a graph with two kinds of edge. serves points up and answers why: feedback flows along it. " +
    "governs points down and answers where: obligations flow along it. A policy package is an ordinary goal that governs others. " +
    "An edge is accepted when it appears in the goal files in force; there is no further handshake. " +
    "Each edge kind must be acyclic on its own: self-links and longer serves cycles or governs cycles are rejected with the involved goals " +
    "named. Oppositely directed edges of different kinds are not by themselves a cycle in either relation. " +
    "Resolution follows accepted governs edges transitively, root first, to build a goal's obligations; the submitter never chooses which apply. " +
    "Law: holds only tighten. Two bounds merge to the stricter only when they are the same measure (definition, version, unit); otherwise both stand. " +
    "A check's choice is fixed by the governing goal unless marked open. A governed goal that declares a looser threshold or a different choice than one " +
    "it inherits is a resolution error naming both goals, unless the inherited bound is marked open; thresholds and choices alike can be open. " +
    "Conflicts (incompatible choices, unsatisfiable bounds) fail loudly and stop resolution until an owner settles them. " +
    "Authority follows imposition: only the owner of the goal that imposed a bound can loosen it; open is that owner delegating in advance. " +
    "The resolved obligations and their hash go in a lockfile, agrestic.lock. Loosening is detected mechanically by diffing resolved rules.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
