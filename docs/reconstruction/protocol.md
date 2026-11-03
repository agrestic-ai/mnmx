# Reconstruction protocol

The README asks: if every artifact were deleted and regenerated from the goals,
would we be satisfied? This experiment runs that question against Agrestic
itself and uses the answer to refine the goals.

## Loop

1. **Goals.** `goals/` holds Agrestic's own goals in its own format. Holds are
   mechanical (exports, a publishable build, no network or program in the
   package, zero deps, strict typecheck, tests that pass and name one entry
   each, and how many of each goal's acceptance entries no passing test
   names); the principles from the README are the roots every other goal
   serves, and the build plan's phases are the objectives the project serves.
2. **Rebuild.** A fresh agent with no memory of this repository gets a copy of
   `goals/` and nothing else, and builds the package in an isolated directory.
   It is told not to look at the original. It reports what it found ambiguous.
3. **Measure.** `npm run measure -- <dir>` runs the trusted runner
   (`scripts/runner.ts`): it typechecks under `--strict`, tests and builds the
   reconstruction, attests the results, and asks the engine to `check` them
   against the holds in `goals/`. The same script run on the original passes
   every hold.
4. **Judge behavior and code.** A second fresh agent fills in
   `scripts/reconstruction/checklist.md`, comparing the reconstruction with
   the goals and the original. Run independent behavioral probes for important
   invariants; distinguish demonstrated behavior, observed failures, and
   inspection-only conclusions. The original can have defects too, so closeness
   is not proof of correctness. Separately score the rubrics in
   `goals/judges/` (code narrative, essential, focus, fidelity and cost, and
   whether tests demonstrate the entries they name). State whether these are
   independent evaluator scores or executions of the pinned judge.
5. **Refine.** Where the reconstruction diverged because a goal was silent or
   vague, the goal is changed; where it diverged because the agent ignored a
   clear statement, the goal stays. Then repeat from step 2 with a new agent.

Scores and goal changes per iteration are in `docs/reconstruction/report.md`.

Source archives (`*.tar.gz`) of each original snapshot and reconstruction are
kept beside their iteration on the machine that ran it, not in git: the
repository holds the reports, probes, measurements and hashes, and links to an
archive work only where the archives are present.
