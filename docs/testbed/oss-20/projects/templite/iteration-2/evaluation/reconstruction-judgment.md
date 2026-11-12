# Independent iteration-2 reconstruction judgment

ACCEPT against the scoped contracts: 10/10 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| templite-C01 | templite-render/object-placeholder | pass | pass |
| templite-C02 | templite-render/array-placeholder | pass | pass |
| templite-C03 | templite-render/nested-path | pass | pass |
| templite-C04 | templite-render/trimmed-path | pass | pass |
| templite-C05 | templite-render/missing-null | pass | pass |
| templite-C06 | templite-render/falsey-values | pass | pass |
| templite-C07 | templite-render/repeat-placeholder | pass | pass |
| templite-C08 | templite-render/literal-multiline | pass | pass |
| templite-C09 | templite-render/no-html-escape | pass | pass |
| templite-C10 | templite-render/immutable-input | pass | pass |
| templite-X01 | templite-render/missing-null | pass | pass |
| templite-X02 | templite-render/no-html-escape | pass | pass |
| templite-X03 | templite-render/trimmed-path | pass | pass |

## Nonpasses and classification

No candidate or baseline nonpasses in the executed suites. No material new ambiguity found; no goals changed.

## Qualitative source observations (separate from functional results)

Source inspection: replacement applies to each single-line double-brace match, trims the path, traverses dot keys, renders nullish values empty and otherwise uses ordinary string conversion. Multiline placeholder keys and traversal beyond falsey primitives are excluded.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 10/10 pass; original extra 3/3 pass. No project-level refinement was needed.
