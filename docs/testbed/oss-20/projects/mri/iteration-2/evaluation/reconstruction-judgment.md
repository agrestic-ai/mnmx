# Independent iteration-2 reconstruction judgment

ACCEPT against the scoped contracts: 11/11 stable cases and 3/3 unchanged iteration-1 extra cases pass. Same-ID movement shows no new regression.

## Same-ID evidence

| Case | Goal/entry | Iteration 1 | Iteration 2 |
| --- | --- | --- | --- |
| mri-C01 | mri-parse/empty | pass | pass |
| mri-C02 | mri-parse/long-values | pass | pass |
| mri-C03 | mri-parse/short-groups | pass | pass |
| mri-C04 | mri-parse/negation | pass | pass |
| mri-C05 | mri-parse/repetition | pass | pass |
| mri-C06 | mri-parse/terminator | pass | pass |
| mri-C07 | mri-options/string-values | pass | pass |
| mri-C08 | mri-options/boolean-values | pass | pass |
| mri-C09 | mri-options/aliases | pass | pass |
| mri-C10 | mri-options/defaults | pass | pass |
| mri-C11 | mri-options/unknown-stop | pass | pass |
| mri-X01 | mri-options/aliases | pass | pass |
| mri-X02 | mri-parse/terminator | pass | pass |
| mri-X03 | mri-options/defaults | pass | pass |

## Nonpasses and classification

Original baseline mri-X01 remains a reproduced defect; candidate X01 remains pass → pass. Classification: original has a defect against mri-options/aliases combined with mri-parse/repetition. Exact probe: mri(['-x','2','--size','3'], {alias:{size:['x','s']}}). Expected all three names x/s/size to mirror [2,3]; archived original returns 2 for each name. Candidate returns the ordered arrays. This is not a candidate failure and does not justify weakening either requirement. Baseline was rerun through original-extra-runner.mjs after extracting the frozen original archive.

## Qualitative source observations (separate from functional results)

Source inspection: alias groups propagate declared types and append repeated values; defaults fill only absent flags. Group handling, negation, terminator and unknown callback early return are present. Options reuse/mutation, malicious keys and unusual empty assignments are excluded.

Source review followed the goals-first plan and executed probes. Builder tests and reports were not used as acceptance evidence. No pinned qualitative judge model ran; these are evaluator observations, not rubric scores or implementation-similarity judgments.

## Reproduction and limits

Run `sh -x reproduce.sh` from this evaluation directory. stable-probes.mjs is a byte-identical archive of evaluator/probes.mjs; independent-probes.mjs and mapped extra-cases.json are byte-identical to iteration 1. Original-adapter.mjs changes only the import to the archived stable suite. Commands and raw assertion evidence are retained in commands.log and reproduction-command.log. The four result JSON files are plain arrays. artifact-verification.json records runtime, archive hashes, bundle identity, probe identity and frozen/archive agreement. Snapshot extraction uses temporary paths; candidate evidence refers to iteration-2/frozen. Frozen inputs, archives and evaluator suites were not edited.

Finite executed probes support this scoped judgment, not exhaustive equivalence. Original stable suite 11/11 pass; original extra 2/3 (X01 baseline defect) pass. No project-level refinement was needed.
