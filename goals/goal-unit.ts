import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "goal.unit",
  statement: "A goal is a statement of what should be true, with one accountable owner and up to three facets, all of which one goal may carry.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    owner: "The owner is accountable: a person (op:), or a team or role (team:, role:) that decides by a process of its own. An agent, a runner, an engine or a bare name cannot own a goal, and is refused when the goal is defined.",
    facets: "The facets are hold (a bound on a mechanical measure; gates every submit it governs; was called constraint or rule), target (a number tracked over time; was called objective), and judge (a reference to a reusable evaluator, with criteria and scale owned by this goal; guides review; was called principle).",
    acceptance: "A goal may list acceptance entries, each keyed by an id unique within the goal (lowercase words joined by hyphens) and each one condition of its statement that can be checked on its own; reviewers, judges and rebuilders read them.",
    demonstrated: "A goal may hold on its acceptance entries being demonstrated: a trusted runner attests, per goal, which entries passing tests name, and the demonstrated measure counts the entries that remain. A goal file asks for it by name, and goal builds it from the goal's own entries; it is refused on a goal with none. Entries gate only through such a hold.",
    workspace: "A goal may own a workspace: a git repo where work lands.",
    lifecycle: "Every live goal has a lifecycle state (active, waiting, blocked, finished, stopped) separate from how well it is doing, and every active, waiting or blocked goal has a next review: a time, an event, or new evidence. A time that is not a timestamp is refused.",
    "measure-kinds": "Measures are quantities (a number; bounds are min/max thresholds; they get series), checks (pass/fail with a reason; the bound is a fixed choice; no series) or a named person's approval (the bound is simply required).",
    "measure-identity": "A measure's identity is the input it reads, its version and its unit; authors bump the version when the definition changes. Measures are pure.",
    verdicts: "Every verdict is pass, fail or unknown, and unknown never passes.",
    "mechanical-gate": "Only mechanical measures gate: a hold on a judgment is refused; a named person's approval is mechanical.",
    "judgment-provenance": "Judgment provenance is explicit at the trusted input boundary: known judgment sources, including the reserved judge: and judgment: input namespaces, remain judgments when read through a numeric value or check callback. Such a hold is refused when the goal is defined, and again at resolution for a goal built any other way; a measure cannot relabel judgment evidence as a mechanical artifact.",
    "harness-classifies": "Arbitrary payload semantics are not inferred: the harness is responsible for truthful source classification, and ordinary attested artifact quantities remain mechanical.",
    "typed-facets": "In a goal file the facets are typed against each other: a hold matches its measure's kind (a threshold on a quantity, a choice of the type the check reads, true for an approval), a target needs a quantity, and a judge comes with its criteria. A mismatch does not typecheck, and goal refuses it at runtime as well.",
    defaults: "A set of goal files shares fields such as the owner and next review through goal.with(defaults), which returns a goal function for that set; a goal's own value wins over the default.",
    "binding-goal": "Every result and every block is named after the goal whose bound binds: the last goal to tighten it, or the one that imposed it.",
    due: "Due and overdue timed reviews are queryable, so a standing goal needs no constantly running agent.",
    "hold-first": "Whether a goal can block must be obvious at a glance, so wherever a goal is shown, the hold comes first and loudly.",
    "ref-ids": "Goal ids are single git ref components, with no slash, since they name refs and one goal's ref must never be a directory of another's; an id that is not one is refused when the goal is defined.",
  },
  serves: ["constraints", "policy.as.goals"],
});
