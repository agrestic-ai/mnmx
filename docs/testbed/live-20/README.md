# Live Terra builder / Sol reviewer cohort

The live driver wires two distinct agent roles into the reference harness. Initial
builds receive only fixed requirements. Every frozen attempt is checked by the
independent registered probes and Agrestic, then reviewed by a fresh Sol agent.
Repairs receive the concrete failing cases and cited review findings. Goals and
registered case definitions remain fixed throughout the cohort.

A project is accepted only if its mechanical check **and** independent review
pass. Review judgments are recorded separately, never relabeled as mechanical
acceptance evidence. Both passing and failing attempts are retained. There are
at most two repairs after each fresh initial build.

## Transport

`live-loop.mjs` exposes a durable filesystem handoff protocol. A live coordinator
uses the agent tools to dispatch `gpt-6.1-terra` for build/repair requests and
`gpt-6.1-sol` for review requests. This run uses that real tool dispatch, with
fresh contexts and recorded task IDs. The Node process does not embed model API
credentials or claim that writing a model name invokes it. Multiple unrelated
projects may share a fresh batch agent; each project's subsequent handoff uses
a different fresh agent. Filesystem isolation is instructional.

Commands from the repository root:

```sh
node scripts/testbed/live-suite.mjs prepare /absolute/new-series
node scripts/testbed/live-suite.mjs run /absolute/new-series
# While run waits, the coordinator dispatches these requests:
node scripts/testbed/live-suite.mjs pending /absolute/new-series
node scripts/testbed/live-suite.mjs seal /absolute/new-series
node scripts/testbed/live-suite.mjs report /absolute/new-series
```

`prepare` snapshots all 20 current goal bundles and the latest fixed stable/extra
suites, verifies adapter case identity on historical artifacts, and preserves an
original-project manifest. `run` launches bounded live loops; it waits for actual
agent responses. It does not substitute recorded patches or simulated reviews.

## Response contract

Builders respond beside `request.json` with `requestHash`, `model`, and the actual
`agentId` after editing only the designated workspace. Reviewers also return
`verdict`, `findings`, and `reportPath`. Each finding cites an existing `goalId`
and `entryId`, a classification, expected and observed behavior, and an evidence
file within `reviewOutput`. A failed review requires a cited finding. Review
reports and probes live outside the frozen candidate. Finished requests, attempts
and workspaces are hash-checked before later handoffs.

## Metrics

[Overall results](results.md) and [Series 1](series-1/results.md) contains all same-ID transitions. The summary
separates initially accepted projects, successful repairs, exhausted/error runs,
case repairs, transient repair regressions and comparisons with the historical
artifacts. Fixed-case counts are comparable within projects; cross-project raw
counts do not establish completeness. Review-discovered behavior remains labeled
separately from the pre-registered mechanical suite.

No goals or prior reconstruction artifacts are changed by the live runs. Historical
failures are retained even if a later feedback-assisted artifact passes.

The final aggregate includes a separate [preserved-failure recovery track](recovery-1/results.md). After all requests finish, `seal` records full run-tree identities; report refuses subsequent edits. Current driver metrics distinguish combined acceptance recovery, fixed-case repair success, and review-only recovery.
