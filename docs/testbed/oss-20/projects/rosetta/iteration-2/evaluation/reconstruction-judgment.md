# Independent iteration-2 reconstruction judgment

ACCEPT against the scoped contracts: 11/11 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| rosetta-C01 | rosetta-state/initial-locale | pass | pass |
| rosetta-C02 | rosetta-translate/basic-translation | pass | pass |
| rosetta-C03 | rosetta-translate/locale-override | pass | pass |
| rosetta-C04 | rosetta-translate/nested-paths | pass | pass |
| rosetta-C05 | rosetta-translate/template-paths | pass | pass |
| rosetta-C06 | rosetta-translate/callback | pass | pass |
| rosetta-C07 | rosetta-translate/missing-translation | pass | pass |
| rosetta-C08 | rosetta-state/merge-table | pass | pass |
| rosetta-C09 | rosetta-state/live-table | pass | pass |
| rosetta-C10 | rosetta-state/instance-isolation | pass | pass |
| rosetta-C11 | rosetta-translate/raw-values | pass | pass |
| rosetta-X01 | rosetta-state/merge-table | pass | pass |
| rosetta-X02 | rosetta-translate/raw-values | pass | pass |
| rosetta-X03 | rosetta-translate/callback | pass | pass |

## Nonpasses and classification

No candidate or baseline nonpasses in the executed suites. No material new ambiguity found; no goals changed.

## Qualitative source observations (separate from functional results)

Source inspection: closure state tracks locale and dictionary; set performs shallow assignment, table exposes the live dictionary, and lookup handles dot/array paths. Translation preserves raw values and callback results. Debug entry points and prototype-sensitive keys are excluded.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Rosetta dependency source modules were checked byte-for-byte against their archived dependency snapshots. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 11/11 pass; original extra 3/3 pass. No project-level refinement was needed.
