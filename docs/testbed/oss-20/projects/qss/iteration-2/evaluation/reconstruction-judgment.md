# Independent iteration-2 reconstruction judgment

ACCEPT against the scoped contracts: 10/10 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| qss-C01 | qss-encode/scalar-values | pass | pass |
| qss-C02 | qss-encode/escaped-values | pass | pass |
| qss-C03 | qss-encode/array-values | pass | pass |
| qss-C04 | qss-encode/undefined-values | pass | pass |
| qss-C05 | qss-encode/literal-prefix | pass | pass |
| qss-C06 | qss-decode/typed-values | pass | pass |
| qss-C07 | qss-decode/repeated-keys | pass | pass |
| qss-C08 | qss-decode/empty-values | pass | pass |
| qss-C09 | qss-decode/uri-values | pass | pass |
| qss-C10 | qss-decode/bad-escape | pass | pass |
| qss-X01 | qss-encode/array-values | pass | pass |
| qss-X02 | qss-decode/repeated-keys | pass | pass |
| qss-X03 | qss-decode/bad-escape | pass | pass |

## Nonpasses and classification

No candidate or baseline nonpasses in the executed suites. No material new ambiguity found; no goals changed.

## Qualitative source observations (separate from functional results)

Source inspection: encode enumerates flat values and array entries; decode performs URI decoding, finite numeric and boolean conversion, then repeated-key accumulation. Encoded-key decoding, raw equals values and empty ampersand segments are excluded.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 10/10 pass; original extra 3/3 pass. No project-level refinement was needed.
