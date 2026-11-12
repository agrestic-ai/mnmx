# Independent iteration-2 reconstruction judgment

ACCEPT against the scoped contracts: 9/9 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| obj-str-C01 | obj-str-classes/include-truthy | pass | pass |
| obj-str-C02 | obj-str-classes/exclude-falsey | pass | pass |
| obj-str-C03 | obj-str-classes/truthy-objects | pass | pass |
| obj-str-C04 | obj-str-classes/mixed-spacing | pass | pass |
| obj-str-C05 | obj-str-classes/empty-null | pass | pass |
| obj-str-C06 | obj-str-classes/literal-keys | pass | pass |
| obj-str-C07 | obj-str-classes/enumeration-order | pass | pass |
| obj-str-C08 | obj-str-classes/inherited-enumerable | pass | pass |
| obj-str-C09 | obj-str-classes/unchanged-input | pass | pass |
| obj-str-X01 | obj-str-classes/inherited-enumerable | pass | pass |
| obj-str-X02 | obj-str-classes/unchanged-input | pass | pass |
| obj-str-X03 | obj-str-classes/enumeration-order | pass | pass |

## Nonpasses and classification

No candidate or baseline nonpasses in the executed suites. No material new ambiguity found; no goals changed.

## Qualitative source observations (separate from functional results)

Source inspection: for-in enumeration selects truthy values and joins selected literal keys. This includes inherited enumerable strings and respects shadowing; symbols and nonenumerables are absent. Recursive/variadic classnames behavior is excluded.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 9/9 pass; original extra 3/3 pass. No project-level refinement was needed.
