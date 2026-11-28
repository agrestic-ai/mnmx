import { demonstratedGoal } from "./define.ts";

export default demonstratedGoal({
  id: "goal.unit",
  statement: "A goal is a statement of what should be true, with one accountable owner and up to three facets, all of which one goal may carry.",
  acceptance: {
    critique: "A goal may carry a nonempty critique question or instruction for investigating a project revision. The field is optional and does not affect holds, targets or judging.",
    owner: "The owner is accountable: a person (op:), or a team or role (team:, role:) that decides by a process of its own. An agent, a runner, an engine or a bare name cannot own a goal, and is refused when the goal is defined.",
    facets: "The facets are hold (a bound on a mechanical measure; gates every submit it governs), target (a number on a quantity's scale, tracked over time) and judge (a reusable evaluator, with criteria and a scale this goal owns; guides review). One goal may carry all three.",
    acceptance: "A goal may list acceptance entries, each keyed by an id unique within the goal (lowercase words joined by hyphens) and each one condition of its statement that can be checked on its own. An entry id that is not one, an empty entry or one listed twice is refused.",
    demonstrated: "A goal may hold on the demonstrated measure, which goal builds from the goal's own entries and refuses on a goal with none. Its input, attested per goal by a trusted runner, lists the entries passing tests demonstrate, and its value is how many entries remain. Entries gate only through such a hold.",
    workspace: "A goal may own a workspace, a git repo where work lands, and work lands only in the workspace of the goal it is submitted to.",
    lifecycle: "Every live goal has a lifecycle state (active, waiting, blocked, finished, stopped) separate from how well it is doing, and every active, waiting or blocked goal has a next review: a time, an event, or new evidence. A time that is not a timestamp is refused. The goal helper defaults omitted state to active; invalid states are refused at definition and graph ingestion, before they can influence dependency decisions or prevent their audit records.",
    dependencies: "A goal may declare dependsOn as an array of distinct valid goal ids; omission means no prerequisites, including for goals constructed without the goal helper. Invalid arrays or ids and duplicate prerequisites are refused at definition and graph ingestion. Dependency data is detached and frozen with loaded goal definitions. read exposes dependencies as satisfied plus prerequisites (goal and state), separately from the declared lifecycle, which is never automatically promoted or blocked.",
    "measure-kinds": "Measures are quantities (a number; bounds are min/max thresholds; they get series), checks (pass/fail with a reason; the bound is a fixed choice; no series) or a named person's approval (the bound is simply required).",
    "measure-identity": "A measure's identity is the input it reads, its version and its unit; authors bump the version when the definition changes. Measures are pure.",
    verdicts: "Every verdict is pass, fail or unknown, and unknown never passes.",
    "mechanical-gate": "Only mechanical measures gate: a hold with no measure, or on a judgment, is refused; a named person's approval is mechanical.",
    "judgment-provenance": "Inputs under the judge: and judgment: namespaces are judgments whatever callback reads them, so a hold on such a measure is refused when the goal is defined, and again at resolution for a goal built without goal.",
    "harness-classifies": "Any other attested input is mechanical: the engine does not inspect a payload to decide whether a model produced it, and the harness answers for naming its inputs truthfully.",
    "typed-facets": "In a goal file the facets are typed against each other: a hold matches its measure's kind (a threshold on a quantity, a choice of the type the check reads, true for an approval), a target needs a quantity, and a judge comes with its criteria. A mismatch does not typecheck, and goal refuses it at runtime as well.",
    defaults: "A set of goal files shares fields such as the owner and next review through goal.with(defaults), which returns a goal function for that set; a goal's own value wins over the default.",
    "binding-goal": "Every result and every block is named after the goal whose bound binds: the last goal to tighten it, or the one that imposed it.",
    due: "Due and overdue timed reviews are queryable, and reviews waiting on an event or evidence are listed apart, so a standing goal needs no constantly running agent.",
    "hold-first": "A goal's one-line summary, which read returns, leads with its hold in capitals, before its target and judge, and says when the goal is a statement only.",
    "ref-ids": "Goal ids are single git ref components, with no slash, since they name refs and one goal's ref must never be a directory of another's; an id that is not one is refused when the goal is defined.",
  },
  serves: ["constraints", "policy.as.goals"],
});
