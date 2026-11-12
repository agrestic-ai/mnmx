# Inherited-context validation runs

**Latest revised-goals replay:** Redis passes 53/53 and ripgrep passes 86/86 registered cases, using fresh uncoached builders. Independent review found two additional ripgrep Unicode capture-name failures. See the [revised replay report](revised-replay-2026-11-12.md); earlier results below remain historical.

**Earlier uncoached replay:** Redis passes 49/49; ripgrep passes 84/86 and fails two regex cases. See the [fresh replay report](fresh-replay-2026-11-12.md). The cohort table below retains the earlier selected artifacts, including coached repairs; it does not describe this new experiment.

Fresh isolated builds use the versioned inherited-context requirements. Candidate checks run through Agrestic with protected acceptance obligations. Goal-only builds, independent reviews and any later coached repairs remain separate artifacts. Shared-filesystem isolation is by instruction.

Every project has a breadth map and an executed pinned-original baseline. Baseline failures remain visible; they are not automatically used to weaken requirements. A green registered suite is not completion while independent review or reproduced failures remain unresolved.

| Project | Entries | Suite cases | Original baseline | Consolidated expanded result | Initial independent review |
|---|---:|---:|---:|---|---|
| clsx | 10 | 18 | 17/18 | 18/18 (pass) | available; see report |
| dequal | 10 | 21 | 19/21 | 21/21 (pass) | available; see report |
| dlv | 10 | 20 | 17/20 | 20/20 (pass) | available; see report |
| dset | 10 | 19 | 18/19 | 19/19 (pass) | available; see report |
| flattie | 10 | 21 | 19/21 | 21/21 (pass) | available; see report |
| klona | 10 | 20 | 18/20 | 20/20 (pass) | available; see report |
| mitt | 10 | 19 | 19/19 | 19/19 (pass) | available; see report |
| mri | 11 | 23 | 20/23 | 23/23 (pass) | available; see report |
| obj-str | 9 | 18 | 17/18 | 18/18 (pass) | available; see report |
| p-limit | 9 | 19 | 19/19 | 19/19 (pass) | available; see report |
| p-map | 10 | 21 | 21/21 | 21/21 (pass) | available; see report |
| p-retry | 11 | 24 | 24/24 | 24/24 (pass) | available; see report |
| p-timeout | 11 | 21 | 21/21 | 21/21 (pass) | available; see report |
| qss | 10 | 20 | 20/20 | 20/20 (pass) | available; see report |
| quick-lru | 10 | 20 | 20/20 | 20/20 (pass) | available; see report |
| regexparam | 11 | 21 | 21/21 | 21/21 (pass) | available; see report |
| rosetta | 11 | 20 | 20/20 | 20/20 (pass) | available; see report |
| templite | 10 | 19 | 19/19 | 19/19 (pass) | available; see report |
| tinydate | 10 | 21 | 18/21 | 21/21 (pass) | available; see report |
| yocto-queue | 9 | 19 | 19/19 | 19/19 (pass) | available; see report |
| excalidraw | 7 | 28 | 28/28 | 28/28 (pass) | available; see report |
| redis | 8 | 49 | 49/49 | 49/49 (pass) | available; see report |
| ripgrep | 8 | 86 | 85/86 | 86/86 (pass) | available; see report |

See status.json for exact paths and nonpassing IDs; suites-v2/<project>/coverage.md (or suites-v3 where present) for breadth and omissions; runs/<project>/iteration-N for frozen requirements, reconstructions, measurement evidence and reviews. Existing historical reconstructions are comparative evidence only and are not counted as fresh runs. See goal-refinements.md for justified context corrections.

Consolidated checks are append-only in final-pass-1/<project>; later explicitly coached repairs are checked in runs/<project>/coached-repair-1/check, with selection manifests, exact engine/source/suite hashes, all case results, and protected-obligation measurements. Final independent scrutiny is in final-library-review and the selected large-project run final-review directories. This is finite validation of the declared compatibility slices, not full upstream equivalence or a claim of replay convergence. Scope ambiguities and reference defects remain explicitly labeled in the individual review and coverage reports.

## Verified result

23 projects, 225 protected acceptance entries, and 567 selected suite cases pass. The latest engine check passed 242 tests, typecheck and build. [Completion audit](completion-audit.json) records the selected artifacts and confirms their source, requirements, suites and engine match the pinned evidence. [Engine changes](engine-fixes.md) and [goal refinements](goal-refinements.md) explain the fixes.

Redis and ripgrep needed explicitly coached repairs after independent final review; their original goals-only artifacts and failing results remain preserved. All other selected artifacts are fresh goals-only builds. No new unchanged-goals replay was used to claim convergence.

[Library audit](final-library-review/report.md), [Redis repair review](runs/redis/coached-repair-1/review/report.md), [ripgrep repair review](runs/ripgrep/coached-repair-1/review/report.md), and [Excalidraw review](runs/excalidraw/iteration-2/final-review/report.md) retain decided probes and unspecified diagnostic differences. Flattie's v3 correction assigns the scalar own-data-key case to the leaves entry; its [rerun baseline](final-pass-2/flattie-attribution-baseline.json) preserves the original failure and explains the historical copied metadata.

To reproduce a selected run, use its config.json with scripts/testbed/loop.mjs after replacing output with a new absolute, nonexistent directory. Keep source, bundle, suiteRoot, suites, timeout and zero-repair budget unchanged. Redis and browser checks need loopback access; Excalidraw needs the documented Playwright browser. Requirements and source are frozen in each selected run, and original revision/archive identities are in the suite baseline records. Preparation defaults still select context-v1; use the selected versioned bundle and suite-config paths from status.json/run metadata to reproduce the refined validation.
