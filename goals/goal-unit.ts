import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "goal.unit",
  statement:
    "A goal is a statement of what should be true, with one accountable owner (a person, or a team or role with a named decision process) " +
    "and up to three facets, all of which one goal may carry: " +
    "hold (a bound on a mechanical measure; gates every submit it governs; was called constraint or rule), " +
    "target (a number tracked over time; was called objective), and judge (a reference to a reusable evaluator, with criteria and scale owned by this goal; guides review; was called principle). " +
    "A goal may own a workspace: a git repo where work lands. Every live goal has a lifecycle state " +
    "(active, waiting, blocked, finished, stopped) separate from how well it is doing, and every active, waiting or blocked goal has a next review: " +
    "a time, an event, or new evidence. Measures are quantities (a number; bounds are min/max thresholds; they get series) or checks " +
    "(pass/fail with a reason; the bound is a fixed choice; no series). A measure's identity is the input it reads, its version and its unit; " +
    "authors bump the version when the definition changes. Measures are pure. Every verdict is pass, fail or unknown, " +
    "and unknown never passes. Only mechanical measures gate: a hold on a judgment is refused; a named person's approval is mechanical. " +
    "Judgment provenance is explicit at the trusted input boundary: known judgment sources, including the reserved judge: and judgment: " +
    "input namespaces, remain judgments when read through a numeric value or check callback. Such a hold is refused during validation or " +
    "resolution, before landing; a measure cannot relabel judgment evidence as a mechanical artifact. Arbitrary payload semantics are not " +
    "inferred: the harness is responsible for truthful source classification, and ordinary attested artifact quantities remain mechanical. " +
    "Every result and every block is named after the goal whose bound binds: the last goal to tighten it, or the one that imposed it. " +
    "Due and overdue timed reviews are queryable, so a standing goal needs no constantly running agent. " +
    "Whether a goal can block must be obvious at a glance, so wherever a goal is shown, the hold comes first and loudly." +
    " Goal ids are single git ref components, with no slash, since they name refs and one goal's ref must never be a directory of another's; an id that is not one is refused when the goal is defined.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
