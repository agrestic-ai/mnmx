# Reconstruction protocol

The README asks: if every artifact were deleted and regenerated from the goals,
would we be satisfied? This experiment runs that question against Agrestic
itself and uses the answer to refine the goals.

## Loop

1. **Goals.** `goals/` holds Agrestic's own goals in its own format. Holds are
   mechanical (exports, package shape, zero deps, typecheck, tests); the rest
   are statements; `code.story` is the aspire-goal everything serves.
2. **Rebuild.** A fresh agent with no memory of this repository gets a copy of
   `goals/` and nothing else, and builds the package in an isolated directory.
   It is told not to look at the original. It reports what it found ambiguous.
3. **Measure.** `scripts/reconstruction/measure.ts <dir>` acts as the trusted
   runner: it typechecks, tests and builds the reconstruction, attests the
   results, and asks the engine to `check` them against the holds in `goals/`.
   The same script run on the original passes every hold.
4. **Judge.** A second fresh agent scores the reconstruction on
   `goals/judges/code-story.md` (the goal's own judge) and fills in
   `scripts/reconstruction/checklist.md` against the original (closeness).
5. **Refine.** Where the reconstruction diverged because a goal was silent or
   vague, the goal is changed; where it diverged because the agent ignored a
   clear statement, the goal stays. Then repeat from step 2 with a new agent.

Scores and goal changes per iteration are in `docs/reconstruction/report.md`.
