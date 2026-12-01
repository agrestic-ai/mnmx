# What conversation history would change for mnmx

Baseline `77b63f71`, November 29, 2026. Three authenticated, ephemeral Codex sessions using `gpt-6.1-sol` answered the same question with different evidence. Each ranked three decisions, cited its evidence and proposed an observation that could change the decision. The project packet contained 17 selected files from the committed baseline, including goals, the engine and harness READMEs, CLI and replay guidance, the testbed summary, and the original alignment reader and its test. The history packet used the 189 distinct messages from the expanded evidence preview. Each reviewer was instructed to use only its supplied text. The later local report and reader fix were excluded from the project packet.

## What history changed

| Review | First priority | Other ranked decisions |
| --- | --- | --- |
| [Project only](mnmx-alignment-reviews/project.md) | Recheck independent diagnostics after a gate passes | Trace which package schedules workers; establish external CI pilot evidence |
| [History only](mnmx-alignment-reviews/history.md) | Preserve candidate-specific evidence through verifier failure | Keep goals stable outside deliberate review; coordinate concurrent workers and retain their progress |
| [Combined](mnmx-alignment-reviews/combined.md) | Express the goal library and portable harness in the top-level project outcome | Verify recovery across workers; test whether alignment preserves owner corrections |

The consequential goal edit is at the product level. U75 describes goal-driven development across a process; U80 requests a resumable harness proven from another repository; U126–128 identify reusable goals, evaluations and a harness as the product. The root goal identifies the TypeScript engine package and serves five CI-oriented phases. A reconstruction could satisfy that statement and still miss the workflow the owner described. A candidate acceptance case is for another project to adopt a library goal, interrupt a harness cycle and resume from retained evidence. The current engine contracts and pilot milestones still have independent value.

For worker recovery, the combined review proposed testing concurrent claims, verifier failure and a later recheck of the same candidate. Two existing integration tests passed during follow-up: separate workers dispatched distinct items, and a failed verifier subsequently verified the retained candidate with the same digest. Those tests exercise the cases separately. The remaining proposal is to exercise their interaction before prescribing implementation changes. Follow-up inspection also confirmed that the engine CLI delegates parallel worker execution to the harness.

For alignment, U165 and U166 supply a real correction pair: the owner first floated an exclusive role for the critiquer, then clarified that the critique loop can propose and accept goal changes while goals otherwise stay stable. Correct file and line citations can coexist with the opposite interpretation. Use this pair to check a report’s treatment of reversals and keep the proposal in U188 for periodic review distinct from an instruction to schedule one. This is an acceptance proposal, not a demonstrated semantic failure.

These are differences between three single reviews. Packet selection and model variability affect the rankings. No later correction was held out for a prediction test, and no product goal was edited.

## Change the evidence check first

At the baseline, the existing alignment test passed, yet the evidence preview
found 36 matching turns and returned 33 distinct messages, all from Claude.
It missed the Codex message asking for this very feature. The fixture used
the older user-message event. The local desktop session recorded a completed
UserMessage item. Reading that event brought the default preview to 192
matching turns and 80 distinct messages, all from Codex. Raising the limit to
500 returned 189 distinct messages, 156 from Codex and 33 from Claude. Pi
contributed zero in this checkout. These are discovered messages for qualifying
working directories. They do not establish total lifetime project coverage.

**Proposed acceptance criterion.** Given a project conversation containing a
known owner correction, the evidence preview can locate that correction at
its original line for each supported provider format. A periodic review
should distinguish “no relevant steering found” from “the selection omitted
a known source or era.” The reader fix and regression fixture address the
observed format. Reporting selection coverage by source and date remains a
proposal. A recent window makes sense for periodic updates. For an initial
project retrospective, the default window omitted every early Claude decision
in the collected evidence.

## Keep the existing reconstruction and judging goals

An early owner request asked whether the project could be reconstructed from
its goals. The package goals already describe reconstruction success and the
replay skill specifies a fresh build, a frozen candidate and independent
evaluation. A useful check on the next replay is whether the rebuilt product
can recover an identifiable owner correction from a supported session. The
existing reconstruction workflow can exercise that case. Another general
reconstruction goal would duplicate the existing intent. Evidence includes
Claude on November 2 at 04:42 UTC, line 510, and [the goal bundle](../../goals/README.md)
and [replay skill](../../skills/goal-replay/SKILL.md).

The owner also questioned a single coarse score for the whole codebase and
asked for the judges to run against the current code. mnmx already separates
contract fidelity, complexity, scaling and other dimensions, with a rubric
and rationale per goal. When reporting a judgment, show which dimension
changed, which candidate was judged and the observation behind its score.
The available steering supports that decision without specifying a new numeric
scale. Evidence includes Claude on November 2 at 05:05 and 05:33 UTC, lines
615 and 809, and [judge acceptance](../../goals/judges.ts) and
[quality dimensions](../../goals/README.md).

## Priority and limits

The directly reproduced ingestion failure deserves attention before adjusting
judge scales or adding goals. This checkout has no root `mnmx/loop.json` from
which to identify a current project queue head. Queue neglect is unverified.
The run produced a reader fix and this review. Goal changes and scheduling
remain proposals.
