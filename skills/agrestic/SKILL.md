---
name: agrestic
description: Define and govern software work with Agrestic goals, attested evidence, signed records, and a read/check/submit harness. Use when a user asks to adopt Agrestic or work in an Agrestic-governed repository; skip for ordinary coding tasks without Agrestic.
---

# Use Agrestic

Agrestic is a headless TypeScript library with an optional `agrestic` command wrapper. The engine itself is not an agent or scheduler. The separately installed `@agrestic/harness` can launch configured builders and reviewers and retain resumable replay evidence. The host agent chooses and does work; a project harness connects that work to `@agrestic/engine`. To execute the library or CLI, the host needs a shell or code runtime with Node.js 22.18+ and the package built or installed there; `GitStore` also needs `git`. A chat surface with no repository or code execution can help draft goals and review records, but cannot itself run a check or land a change. Do not claim that this skill supplies runtime access, signer keys, a store, a runner, or approval authority.

## Find the operating context

- In an existing Agrestic project, inspect its goal definitions, harness, store, trusted identities, lockfile, and repository instructions. Prefer the project's runner and conventions over creating a second harness. Read the package's `docs/harness.md` and `docs/design.md` when present; this skill must also work when installed alone.
- If the project has an `agrestic.config.mjs`, the optional CLI can call its configured engine: `agrestic read GOAL`, `agrestic check GOAL`, or `agrestic submit GOAL`. `--config PATH` chooses another config. `check` and `submit` require the config's `submission(goal)` to prepare the request; `read` does not. `submit` is an explicit write attempt. The config is trusted executable JavaScript, so inspect it before running. `agrestic init` only writes a non-overwriting, ephemeral `demo` config with a test-success hold; it is a starting example, not a durable harness. In a fresh directory, `npx @agrestic/engine init` works after the package is published, without a local package import in the generated config. Do not imply an npm release exists before verifying one.
- For a new integration, define plain-data goals with `goal()` and explicit owner, statement, workspace for a work goal, and `nextReview`. Use `serves` for shared purpose, `dependsOn` for prerequisites, and `governedBy` for inherited holds. A prerequisite must be `finished` in the loaded definitions before a dependent goal can claim or submit work. Use `context` only when the user needs scoped organizational priorities, grants, or protected obligations.
- Distinguish a `hold` (a gate), a `target` (an aim), and a `judge` (a recorded qualitative score). A hold needs a measure and evidence; do not treat a target or judgment as authorization to land.

## Capture an existing project as reconstructable goals

When the user wants another agent to reproduce a project's functionality, use
`goal-replay` if installed. The essential workflow is also usable without that
skill: inspect documented public contracts and representative execution paths,
record the original revision and any local changes, and create a source-free
builder bundle with stable goal IDs, observable acceptance entries, runtime
requirements, public interfaces, and explicit scope exclusions. Keep source
citations, confidence, unresolved intent, baseline results, and test runners in
an evaluator-only area. Internal architecture is free unless compatibility
requires it.

Prepare independent visible and held-out checks mapped to goal/acceptance IDs.
Run both splits against the pinned original before a rebuild; classify any
baseline failure instead of silently weakening a goal. Use the standalone
harness's project config to launch a fresh build, fresh review, and bounded
feedback-assisted repairs. Keep goals fixed throughout that run. A corrected
requirement or evaluator starts a new run; preserve the old evidence. A passing
suite demonstrates its cases, not complete behavioral equivalence. The shipped
`goal-replay` skill's standalone reference supplies the config workflow.

## Drive the engine

The application creates a `Store`, a stable engine signer, and a `KeyRing` containing the public keys of the engine, runners, and accountable people. Agents may use per-session keys. Keep private keys outside source control. An agent submission names a trusted `op:` person in `onBehalfOf`; it cannot declare its own accountability. The engine verifies record chains when reading them.

1. `engine.read(goalId)` to inspect state, obligations, dependencies, certification, and context. Resolve unknowns before acting. `engine.due()` identifies timed reviews.
2. Prepare a change against `base`, then ask the store for the exact candidate on the current workspace head: `store.candidate(workspace, head, base, change)`. Run tests or other evaluators on that candidate. Have a trusted runner or authorized person call `attest(signer, { name, subject: candidate, content })` for each input a measure needs. The submitting actor cannot attest its own inputs; ordinary artifacts also cannot be attested by the accountable person.
3. Call `engine.check({ requestId, goal, base, change, actor, onBehalfOf, why, inputs })`. Inspect `verdict`, `blocks`, `dependencies`, and `rejectedInputs`. `unknown` does not pass. A check is a preview; it does not land.
4. Once the candidate and evidence are ready, call `engine.submit` with the same request data, optionally `scope` for a held claim and `expect` for an observable outcome. It returns `kind: "land"`, `"override"`, or `"reject"`; inspect and report the outcome. A rejection is recorded. Repeating a `requestId` replays its recorded result, so use a new ID for a genuinely new attempt after fixing a rejection.

`GitStore` points to a bare or server-side repository and moves refs; it does not update a checked-out working tree. A change is a commit SHA. `MemoryStore` is useful for a local proof of concept; seed a workspace first, and pass a file patch as the change. If the head moves, compute and test the new candidate and get new attestations. Do not reuse evidence for a different subject. When a submitted change updates goal definitions, reload them only after it lands; that change is evaluated under the preceding policy.

For longer work, use `engine.claim`, `checkpoint`, and `release` through the existing harness. A claim is an audited work lease, not a passing verdict. Do not bypass a failed or unknown hold by editing policy mid-submit. Break-glass overrides are exceptional, require the engine's named-person authority, and cannot bypass protected context obligations or unfinished dependencies.

## Report the result

Show the goal and candidate, the verdict and blocking reasons, evidence names and subjects, and whether a signed land or rejection record exists. If the host has no execution environment, provide the proposed goal and harness files or a concrete integration plan, and state which checks remain unrun.
