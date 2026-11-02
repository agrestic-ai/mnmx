import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "goal.unit",
  statement:
    "A goal is a statement of what should be true, with one accountable owner (a person, or a team or role with a named decision process) " +
    "and up to three facets, all of which one goal may carry: " +
    "hold (a bound on a mechanical measure; gates every submit it governs; was called constraint or rule), " +
    "target (a number tracked over time; was called objective), and judge (an agent that scores it; guides review; was called principle). " +
    "A goal may own a workspace: a git repo where work lands. Every live goal has a lifecycle state " +
    "(active, waiting, blocked, finished, stopped) separate from how well it is doing, and every active, waiting or blocked goal has a next review: " +
    "a time, an event, or new evidence. Measures are quantities (a number; bounds are min/max thresholds; they get series) or checks " +
    "(pass/fail with a reason; the bound is a fixed choice; no series). A measure's identity is the input it reads, its version and its unit; " +
    "authors bump the version when the definition changes. Measures are pure. Every verdict is pass, fail or unknown, " +
    "and unknown never passes. Only mechanical measures gate: a hold on a judgment is refused; a named person's approval is mechanical. " +
    "Every result and every block is named after the goal whose bound binds: the last goal to tighten it, or the one that imposed it. " +
    "Due and overdue timed reviews are queryable, so a standing goal needs no constantly running agent. " +
    "Whether a goal can block must be obvious at a glance, so wherever a goal is shown, the hold comes first and loudly.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
