---
name: goal-replay
description: Bootstrap reconstructable goals from an existing repository, or replay and refine those goals by having a fresh agent rebuild the project from the goals alone and independently evaluating the result. Use when the user asks to capture a repo's intended behavior as goals, run a reconstruction or replay iteration, rebuild from goals, or refine goals from a rebuild's gaps; also to resume an interrupted replay series. Not for ordinary implementation, refactoring, or project planning.
---

# Goal Replay

The question is: if every artifact were deleted and regenerated from the goals,
would we be satisfied? Answer it by rebuilding from the goals alone and checking
the rebuild's behavior. Behavioral equivalence and explicit public contracts
matter; source similarity, clean code and passing self-written tests do not
establish that a feature is present.

## Choose the mode

- **Bootstrap:** derive or reconcile goals from an existing repo. Read
  [bootstrap.md](references/bootstrap.md). Stop after the goals, evidence map
  and acceptance suite unless replay was also requested.
- **Replay:** rebuild from existing goals, measure, evaluate, then refine gaps.
  Read [replay.md](references/replay.md).
- **Bootstrap and replay:** do both in order.
- **Standalone build/review/repair:** run the installed `@agrestic/harness` with
  automatic fresh builder and reviewer sessions. Read
  [standalone.md](references/standalone.md) for packaging the goals and checks,
  configuring adapters, and running from the target project.
- **Resume:** use the standalone harness's `resume` command for its run directories.
  For manually coordinated historical iterations, read replay.md's "Resume"
  section. Never redo a completed phase or overwrite a preserved artifact.

When asked to make an existing project reproducible, default to bootstrap and
prepare a runnable harness configuration; only spend on live model calls when
replay is requested. Bootstrap alone is not a reconstruction proof.

Use the current repo unless the user names another. Honor repository
instructions and existing local changes; never reset the tree. Do not replace
the original implementation, publish, or merge a reconstruction as part of this
workflow. Prefer the repo's own conventions (an existing protocol, measure
script, report or iteration layout) over the defaults here.

## One replay cycle

Each cycle produces durable artifacts in order, so it can be audited and resumed:

1. **Manifest** the frozen goals bundle (file list with hashes) before building.
2. **Build** with a fresh-context builder that receives only the bundle.
3. **Freeze** the reconstruction (archive plus identity) before anyone evaluates it.
4. **Measure** with the trusted harness; confirm the bundle is unchanged.
5. **Evaluate** with a separate fresh evaluator against the stable acceptance
   suite, plus labeled extra probes; quality rubrics reported separately.
6. **Classify** every material divergence (table below) and refine the goals.
7. **Report** the cycle and decide: next cycle, ask the user, or stop.

The builder and evaluator are different fresh agents, and neither is you. If
fresh-context delegation is unavailable, say a same-context rebuild is not an
independent replay and do not report it as one.

## What belongs in goals

Goals specify observable behavior, public compatibility contracts, invariants,
failure semantics, constraints, and intended quality. Include examples where
they resolve ambiguity. Leave internal algorithms, helper names and file layout
free unless they are themselves requirements. Do not make an existing defect
normative because a test or implementation reproduces it.

Prefer the repo's own goal format. For a new format, readable Markdown is
enough; do not introduce Agrestic or another engine just to use this skill.
Keep goal IDs stable and separate mechanical acceptance from qualitative review.
A goal says what must be true and how a harness could observe it, without
embedding the old implementation.

Everything else (source evidence, assumptions, acceptance cases, probes,
refinement rationale, prior reports) lives in an evaluator-only area. The
builder gets a deliberate bundle, not the README, source or tests by accident.

## Classify before changing a goal

| Finding | Response |
| --- | --- |
| Goal silent or ambiguous | Clarify the intended behavior with rationale; add or name an acceptance case. |
| Clear goal ignored | Record an implementation failure; keep the requirement unchanged. Optionally name a conformance case in the goals if it closes an evidence gap. |
| Original has a defect | Keep the intended requirement; record the baseline defect with a reproduction. |
| Different valid design | Accept it unless an explicit contract is broken. |
| Evaluator assumed an API or behavior | Fix the probe or qualify the finding; never rewrite goals to fit an accidental test. |
| Historical checklist demands what goals never said | Decide whether it is intended. If so it is a silent goal; if not, drop the check. Not an implementation failure either way. |
| Infeasible, inconsistent, or a real product choice | Explain the options and impact; get the user's decision and record it as an approved contract change. |

Refinement never weakens acceptance to pass the latest build. Ask the user only
when a choice materially changes the intended product and cannot reasonably be
inferred; continue unaffected work meanwhile.

## Budget and stopping

Follow the user's iteration or time budget. A single replay request means one
full cycle. For an unspecified iterative request, announce a cap of three cycles
before starting. Never start an unbounded loop or background automation.

Claim convergence only when no material ambiguity or required-feature failure
remains, the important acceptance cases pass with executed evidence, and one
more fresh replay of unchanged goals agrees. Otherwise report what is
demonstrated and what remains. A budget running out is not success. If the
remaining failures are clear requirements being ignored, say so and stop adding
specification: more words will not fix a builder that skipped the existing ones.

## Deliver

Updated goals with a diff and per-goal rationale, the acceptance-case results
table, gap classification, and reproducible artifacts. No completeness
percentage from an arbitrary checklist; raw probe counts across different
suites are not an improvement metric. Label honestly: inspection-only and
untested behavior, coached repairs, instruction-only isolation, and rubric
scores that are evaluator judgments rather than runs of a pinned judge model.
