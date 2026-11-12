# Independent iteration-2 reconstruction judgment

REJECT against the scoped contracts: 10/11 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| regexparam-C01 | regexparam-parse/static-route | pass | pass |
| regexparam-C02 | regexparam-parse/root-route | pass | pass |
| regexparam-C03 | regexparam-parse/named-parameters | pass | pass |
| regexparam-C04 | regexparam-parse/optional-parameter | pass | pass |
| regexparam-C05 | regexparam-parse/suffix-parameter | pass | pass |
| regexparam-C06 | regexparam-parse/wildcards | pass | pass |
| regexparam-C07 | regexparam-parse/loose-boundary | pass | pass |
| regexparam-C08 | regexparam-parse/regexp-pass-through | pass | pass |
| regexparam-C09 | regexparam-inject/inject-values | pass | pass |
| regexparam-C10 | regexparam-inject/inject-missing | fail | fail |
| regexparam-C11 | regexparam-inject/inject-no-values | pass | pass |
| regexparam-X01 | regexparam-parse/named-parameters | pass | pass |
| regexparam-X02 | regexparam-parse/loose-boundary | pass | pass |
| regexparam-X03 | regexparam-inject/inject-missing | pass | pass |

## Nonpasses and classification

Candidate regexparam-C10 remains fail → fail. Classification: clear requirement ignored (regexparam-inject/inject-missing), not a new specification gap. Exact stable reproduction is inject('/a/:id/:opt?/*', {}): expected '/a/:id', observed '/a/:id/'. Original snapshot passes this case. The input has no repeated/trailing empty path segment, so the excluded input grammar does not excuse leaving a separator after disappearing optional/wildcard segments. The full stable suite was rerun unchanged, reproducing the assertion in probe-results.json and reproduction-command.log. No weakening or extra goal wording is warranted; the existing acceptance entry explicitly says absent optional and wildcard segments disappear.

## Qualitative source observations (separate from functional results)

Source inspection: parse handles optional named/suffix/wildcard routes, regex identity and loose boundaries. inject maps missing segments to empty text but preserves a final empty segment in its filter; this explains the executed C10 failure. Arbitrary static metacharacter escaping, falsey injection and repeated empty input segments are excluded.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 11/11 pass; original extra 3/3 pass. No project-level refinement was needed.
