# Replay and refine

## Series setup

Do this once, before the first cycle of a series, and reuse it in every cycle.
Without it, cycles are not comparable: each evaluator invents its own probes and
groupings, and raw counts move for reasons unrelated to the goals.

**Acceptance suite.** Write evaluator-only cases with stable IDs (`C01`, ...).
Each names the goal IDs it derives from, a scenario, and the required observable
outcome, including negative cases and state after failure. Derive cases from the
goals, not from the original's tests. Keep the semantic case separate from the
API glue: each candidate gets its own adapter, and only the adapter changes
between cycles. New probes get new IDs. When an approved contract change alters
a case's expected outcome, mark the case revised with the cycle it changed in,
rather than silently editing it.

**Baseline.** Run the trusted harness and the suite against the original and
keep the results. The original is evidence, not an oracle: once goals are
strengthened past it, it may fail cases, which are baseline defects to report.

**Status vocabulary**, for every case and extra probe:

| Status | Meaning |
| --- | --- |
| pass | Executed; required outcome observed. |
| fail | Executed and reproduced; outcome violates a cited goal. |
| inspection | Concluded from reading source only. |
| unsupported | The candidate exposes no surface to exercise it. |
| ambiguous | The goals do not decide the expected outcome. |
| untested | Not attempted, with the reason. |

Probe runners record status per case in JSON and exit nonzero only when the
harness itself breaks, so a requirement failure is never mistaken for a crash.

**Layout.** Use the repo's convention if it has one. Otherwise:

```
docs/goal-replay/
  protocol.md            loop, harness, isolation stance
  report.md              one section per cycle
  acceptance-cases.md    the stable suite (evaluator-only)
  evidence-map.md        goal ID -> source, tests, confidence (bootstrap)
  iteration-N/           one directory per cycle, listed below
```

## Prepare a cycle

Read the goals, the suite, the previous report and any repo protocol. Prior
evidence chooses what to check; it never coaches the builder. Announce the cycle
cap if this is the start of an iterative request.

Before spawning anyone, write into `iteration-N/`:

- `input-manifest.json`: every bundled file path with its SHA-256.
- If goals changed since the last cycle: `goal-refinements.md` (per goal: the
  change, its classification, the evidence that prompted it, and any user
  decision quoted with its date) and `goal-refinements.diff`.
- `original-snapshot.tar.gz` and the original's revision plus local changes.

Copy the bundle into a fresh empty directory outside the repo (for example from
`mktemp -d`), not a worktree that contains the old implementation. Exclude
dependency trees, caches, credentials and private fixtures.

## Build

Spawn a fresh-context builder (in Codex, `fork_turns: "none"`). Give it only the
bundle path, an empty output path, and this brief, adapted for paths and budget:

> Recreate the project from the goals in <bundle>, working only in <output>.
> Read every supplied requirement and leave the bundle unchanged. Do not inspect
> any other copy of this project, its history, previous runs or evaluation
> files. Use ordinary development tools and permitted generic dependencies.
> Build the complete scoped project, add meaningful behavioral tests, run its
> build and checks, and write BUILDER-REPORT.md covering assumptions, every
> ambiguity and how you resolved it, validation run, and known limitations.
> Report when finished. Do not spawn additional agents.

Include required repository safety rules, without their implementation hints.
Isolation on a shared filesystem is an instruction, not a sandbox; disclose
which it was.

**Builder questions.** Answer only by pointing back to the bundle or with
generic tooling facts (how to install a toolchain, a registry outage). Log each
question in the cycle directory. A question the bundle cannot answer is itself
a specification-gap finding. If you give a substantive product answer, the
cycle is coached: say so in the report.

**No feedback loop.** Never pass evaluator findings back to the builder and
count the repaired artifact as goals-only. A repair phase, if the user wants
one, is labeled coached and the first artifact is kept.

**Freeze.** When the builder reports, archive its source (not `node_modules`,
`dist` or caches) as `reconstruction.tar.gz`, record the archive's hash, and
copy the builder report as `builder-report.md`. Evaluation reads only the
frozen copy.

## Measure

Unpack the frozen archive into a fresh directory and run the trusted harness.
First check the supplied goals against `input-manifest.json`; an edited bundle
is a finding. Adapt measurement to the candidate's documented public API, not
the original's internal shape, and record any widening of a measure and why.
Install and build scripts are untrusted project code. Save results as
`measurement.json` with commands, runtime versions and artifact identity, and
run the same harness on the original as `baseline.json`.

## Evaluate

Spawn a separate fresh evaluator. Give it the frozen reconstruction, the goals,
the acceptance suite, the evidence map, the original snapshot and the baseline
results; not the builder's conversation, not this skill. Brief it to:

1. Write `plan.md` from the goals and suite before opening the reconstruction's
   source or builder report.
2. Write an adapter for the candidate's public API and run every suite case,
   plus extra probes for anything the goals require that the suite misses.
   Probes must not import the candidate's own tests or fixtures. Prioritize user
   journeys, negative invariants, state after failure, every backend or store
   variant, and boundary and concurrency cases.
3. Reproduce each suspected failure and confirm the probe encodes a goal it can
   cite before recording `fail`. Otherwise use `ambiguous` or fix the probe.
4. Run the same suite against the original and record baseline defects.
5. Produce the evidence table and, separately, any quality rubrics the goals
   define, stating whether the pinned judge actually ran.

| Case | Goal IDs | Result | Previous | Evidence | Interpretation |
| --- | --- | --- | --- | --- | --- |
| C07 | inputs, submit | fail | pass | `probes.mjs` C07; `src/x.ts:41` | implementation failure |

`Previous` compares the same case ID only. Save `independent-probes.*`,
`probe-results.json`, raw logs and `reconstruction-judgment.md`.

## Classify and refine

Classify every non-pass with the table in SKILL.md. Write refinements for the
next cycle into the next iteration directory, keeping goal IDs stable. When a
clear requirement was ignored, keep it and the recorded failure; naming a
concrete conformance case in the goals is allowed, prescribing the
implementation is not. Do not retrofit acceptance to a reconstruction's
omissions, and do not modify the original to meet strengthened goals unless the
user asks.

## Report

Each `iteration-N/README.md` lists its artifacts, states the isolation used,
and gives a reproduction block that works from that directory: extract archives
into `mktemp -d`, install, run the harness and probes, and state the expected
case results. Recorded evidence may cite temporary paths; say so, and cite
source lines against the archived snapshots.

Append a section to the series report: what changed in the inputs and why,
holds for original versus reconstruction, the acceptance table with movement on
the same IDs, failures in priority order, demonstrated fixes, baseline defects,
quality scores in their own table, and the decision with its reason (next
cycle, user question, or stop).

## Resume

Infer progress from what exists in the latest `iteration-N/`:

| Present | Missing | Continue with |
| --- | --- | --- |
| manifest | reconstruction archive | If a finished builder report exists in the output directory, freeze it. Otherwise discard the partial build and spawn a new builder. |
| archive | `measurement.json` | Measure. |
| measurement | `probe-results.json` | Evaluate with a new fresh evaluator. |
| probe results | report section | Classify, refine, report. |

Re-check the bundle against the manifest first; if goals changed after it was
written, this is a new cycle. Never finish a builder's work in your own context.

## Next cycle

Start a new fresh builder with only the revised bundle and a new evaluator.
Never reuse a builder or evaluator that has seen the original or a prior
cycle's results. Stop by the stated cap and the convergence rule; a finite
replay does not prove every repo behavior is captured.
