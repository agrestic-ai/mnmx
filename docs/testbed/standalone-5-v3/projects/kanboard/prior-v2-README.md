# Kanboard v2 corrected-goal cohort

Same pinned upstream **1.2.48**, commit `ab7c7f2bf2a7985de9f534425319320b00a99a9b`. The public adapter launches the real retained FrankenPHP/SQLite original; source archive, license and runtime evidence remain under `../../../standalone-5/projects/kanboard`. No original source is in the builder goal bundle.

The new contract resolves stored ordering to one contiguous column order across active and closed tasks; status changes only alter visibility/membership. This is an intentional consistency invariant, not emulation of known upstream bugs. Both original baselines are **21/22**, with only case19 failing in each split exactly as expected. These are **baseline defects**, not evaluator failures or candidate failures. Raw outputs and classifications are in `evidence/baseline-summary.json`. All other new checks, including direct unauthenticated/failed-login board access, closed-task move/reopen, defaults reset, persisted closed state/custom columns/viewer rights, and fresh data isolation, pass the real original.

New cases17–22 supplement the unchanged semantic cases01–16. Goal IDs stay stable. See goal-refinements.md and goal-refinements.diff for rationale and exact changes. Both splits exercise every acceptance entry; held-out scenarios vary operation order, insertion locations, state composition and credentials. The tests use real HTTP and Chromium; runtime data stays in temporary directories outside the candidate.

Reproduce baseline from the repo root:

```sh
node docs/testbed/standalone-5-v2/projects/kanboard/checks/visible.mjs docs/testbed/standalone-5-v2/projects/kanboard/original-adapter
node docs/testbed/standalone-5-v2/projects/kanboard/checks/heldout.mjs docs/testbed/standalone-5-v2/projects/kanboard/original-adapter
```

Expected original outcome:21 pass,1 fail per command. The retained original runtime defaults to `/tmp/agrestic-standalone5-kanboard/frankenphp`, with source `/tmp/agrestic-standalone5-kanboard/kanboard-1.2.48`; adapter supports `FRANKENPHP` and `KANBOARD_ORIGINAL_ROOT` overrides. Playwright module and Chromium executable paths can be overridden with `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH`. See v1 runtime preparation instructions for another host. The harness's reviewer-probe validation must not promote case19 as an original-passing regression probe; it remains a fixed intended-goal check.
