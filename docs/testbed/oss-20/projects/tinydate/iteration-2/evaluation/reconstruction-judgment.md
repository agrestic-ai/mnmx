# Independent iteration-2 reconstruction judgment

ACCEPT against the scoped contracts: 10/10 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| tinydate-C01 | tinydate-format/date-tokens | pass | pass |
| tinydate-C02 | tinydate-format/time-tokens | pass | pass |
| tinydate-C03 | tinydate-format/literal-text | pass | pass |
| tinydate-C04 | tinydate-format/repeat-tokens | pass | pass |
| tinydate-C05 | tinydate-format/reuse-renderer | pass | pass |
| tinydate-C06 | tinydate-custom/custom-token | pass | pass |
| tinydate-C07 | tinydate-custom/override-token | pass | pass |
| tinydate-C08 | tinydate-custom/isolated-custom | pass | pass |
| tinydate-C09 | tinydate-format/unknown-token | pass | pass |
| tinydate-C10 | tinydate-format/default-now | pass | pass |
| tinydate-X01 | tinydate-format/time-tokens | pass | pass |
| tinydate-X02 | tinydate-custom/custom-token | pass | pass |
| tinydate-X03 | tinydate-format/reuse-renderer | pass | pass |

## Nonpasses and classification

No candidate or baseline nonpasses in the executed suites. No material new ambiguity found; no goals changed.

## Qualitative source observations (separate from functional results)

Source inspection: eight built-in token functions use local Date getters and padding; each formatter merges its own custom dictionary, and each invocation receives its current Date. Unknown token lookup throws TypeError. No malformed-token grammar is inferred.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 10/10 pass; original extra 3/3 pass. No project-level refinement was needed.
