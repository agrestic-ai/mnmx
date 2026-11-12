# mri independent review

The frozen reconstruction passed all decided checks in this review.
Reviewed the [frozen requirements](../bundle/README.md), [coverage map](../../../../suites/mri/coverage.md), and public candidate entry point. Verified the bundle manifest, frozen file manifest, candidate archive SHA-256, and pinned-original archive SHA-256 before executing the three registered suites and the supplemental probes with Node v26.13.0. The pinned original was extracted to a fresh temporary directory.
## Registered cases

| Suite | Frozen reconstruction | Pinned original |
| --- | --- | --- |
| stable | 11/11 | 11/11 |
| independent | 3/3 | 2/3 |
| breadth | 4/4 | 4/4 |

The rerun matched the recorded candidate and original case statuses.

The following registered pinned-original defects reproduced.

- `mri-X01` replaces the accumulated sequence from mixed short and canonical aliases with a scalar.

## Supplemental cases

| Case | Goal and entry | Frozen reconstruction | Pinned original | Expected outcome or observed boundary |
| --- | --- | --- | --- | --- |
| `mri-R-repeated-negation` | `mri-parse / repetition` | pass | fail | Accumulate negative and affirmative occurrences of the same boolean flag in encounter order. |
| `mri-R-short-group-repetition-and-alias` | `mri-parse / short-groups` | pass | pass | Accumulate repeated short groups, applying a declared string type through an alias and mirroring values. |
| `mri-R-boolean-pushback-preserves-numeric-text` | `mri-options / boolean-values` | pass | fail | Keep numeric text consumed by a boolean in the positional array as text, then honor the terminator. |
| `mri-R-signed-and-exponent-long-assignment` | `mri-parse / long-values` | pass | pass | Coerce attached long flag values written as negative decimals or scientific notation while retaining numeric positionals as strings. |
| `mri-R-unknown-callback-falsy-return-stops` | `mri-options / unknown-stop` | pass | pass | Return the unknown callback’s exact falsy result and do not process later flags. |
| `mri-R-unknown-short-group-spelling` | `mri-options / unknown-stop` | ambiguous | ambiguous | Observe callback argument spelling for the first unknown member of a short group. |
| `mri-R-unknown-long-assignment-spelling` | `mri-options / unknown-stop` | ambiguous | ambiguous | Observe callback argument spelling for an unknown long flag with an attached value. |
| `mri-R-negative-following-value` | `mri-parse / long-values` | ambiguous | ambiguous | Observe parsing of a negative-looking token following a long flag. |

## Findings

- `mri-R-repeated-negation`. Pinned-original defect. The original returns scalar false for the last negation and loses earlier values. The bundle’s negation and repetition requirements together call for `[false, true, false]`.
- `mri-R-boolean-pushback-preserves-numeric-text`. Pinned-original defect. The original adds the number `7` where the goal’s boolean pushback and positional-text rules together require the string `"07"`.
- `mri-R-unknown-short-group-spelling`. Goal ambiguity. The reconstruction passes `-ax`; the original passes `-x`. The goal does not specify full token versus single flag spelling for a group.
- `mri-R-unknown-long-assignment-spelling`. Goal ambiguity. The reconstruction passes `--missing=value`; the original passes `--missing`. The goal does not decide whether the argument includes the attached value.
- `mri-R-negative-following-value`. Goal ambiguity. Both treat `-2` as its own flag. The goals do not specify when a flag-like numeric token should be consumed as the preceding flag’s value.

## Reproduction

The [results](results.json) include executed argument lists, per-case status and details, and isolated reruns of each failing supplemental case. Replace the temporary original directory in those commands with a fresh extraction of the verified original archive. The [supplemental script](probes.mjs) takes the frozen directory as its first argument and accepts an optional mode and case ID.

```sh
root=docs/testbed/context-validation/runs/mri/iteration-1
node "$root/review/probes.mjs" "$root/frozen"
```

The public entry point and package metadata were inspected for consistency with the scoped JavaScript API. No pinned qualitative judge ran.
