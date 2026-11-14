# Independent audit of standalone live runs

Two external Git repositories ran the installed, locally packed harness without chat-mediated agent dispatch:

- Fresh reconstruction: `/tmp/agrestic-regexparam-standalone-fresh-20261114/runs/fresh-1`.
- Preserved-failure repair: `/tmp/agrestic-regexparam-standalone-repair-20261114/runs/repair-1`.

This audit read the completed evidence and executed additional probes separately. It did not modify either run, its requirements, its registered checks, or any model response. The supplemental observations below were not feedback to the builders.

## Execution and integrity

Verified **11 unique actual Codex provider sessions**: five CLI invocations requested `gpt-6.1-terra`, and six requested `gpt-6.1-sol`. Every response JSON exactly matches an `agent_message` in that execution's recorded Codex event stream, carries the request's SHA-256 binding, and came from an invocation using `--output-last-message`. All provider processes exited successfully. No response was supplied by the coordinating chat. Provider session IDs and invocation records are retained in [final-audit.json](final-audit.json); local records are evidence of execution, not a remote cryptographic attestation of model identity.

All **six candidate artifacts**, their archives and extracted file hashes matched. All **29 completed execution seals**, their completion pointers and sealed results matched. The **12 measurements** bind the corresponding candidate and result array; all **24 Ed25519 attestations** verified against their retained runner public keys and content hashes.

Goals and checks matched their original and frozen manifests throughout both runs. Both upstream source copies matched their pinned SHA-256. The repair run's initial candidate exactly matched the preserved failed source manifest. The final repair run's installed `@agrestic/harness/src` is byte-identical to `packages/harness/src` at audit time. The earlier fresh run used an earlier pinned package, whose own retained source manifest still verifies; it is not silently presented as a run of the final code.

In each run, the first held-out process started **45 ms after the final live reviewer exited**. No held-out result was available during any live build or repair.

## Outcomes

| Run | Attempts | Visible | Held-out | Fixed-case regressions | Final Sol | Raw status |
| --- | ---: | --- | --- | ---: | --- | --- |
| Fresh | 3 | 10/11 → 11/11 → 11/11 | 10/11 → 11/11 → 11/11 | 0 | fail | exhausted |
| Preserved failure | 3 | 10/11 → 11/11 → 11/11 | 10/11 → 11/11 → 11/11 | 0 | fail | exhausted |

Both runs autonomously repaired the actual missing-segment injection defect on their first repair: removing an absent final optional or wildcard segment had left a spurious slash. The pinned original returns the required slash-free result. The visible `regexparam-C10` and held-out `regexparam-H10` failures recovered; no registered pass regressed. Both second repairs retained those fixes. **Neither run reached combined acceptance** within the two-repair budget, because independent Sol findings remained.

## Supplemental baseline rechecks

Independent Node.js probes were run against both pinned original copies and all six frozen candidates. These reveal an important distinction between broad stated goals and exact upstream compatibility:

| Observation raised by Sol | Pinned original | Final fresh artifact | Final repair artifact |
| --- | --- | --- | --- |
| Empty values object and `:constructor` / `:toString?` | Inserts inherited native method source | Treats values as absent | Treats values as absent |
| RegExp created in a separate Node `vm` realm | Throws `TypeError` | Returns original RegExp identity, keys=false | Throws `TypeError` |
| Wildcard capture containing a newline | Does not match | Does not match | Matches and retains newline |
| Deseret supplementary-plane uppercase/lowercase pair | Does not match | Does not match | Does not match |

For example, the actual original and every candidate returned `false` for:

```js
parse('/\u{10400}').pattern.test('/\u{10428}')
```

Other probes used `inject('/users/:constructor', {})`, `inject('/users/:toString?', {})`, `parse(vm.runInNewContext('/abc/i'), true)`, and `parse('/files/*').pattern.exec('/files/a\nb/c')`. The full observed values and errors are in [final-audit.json](final-audit.json).

These additional findings are **baseline gaps under the broad fixed goal language**, not mismatches with the pinned upstream implementation. The broad terms “Unicode”, “RegExp input”, and “absent values” allow the reviewers' stronger interpretation, while the original itself lacks that behavior. The frozen Sol verdicts and exhausted statuses remain unchanged. A future series should explicitly classify such baseline differences before interpreting them as failures of upstream compatibility; it should not weaken or rewrite this series' goals after seeing the results.

This audit establishes autonomous live dispatch, preserved attempts, actual repairs, baseline distinctions and zero fixed-case regressions. It does not itself establish crash recovery by interrupting a live provider process; resume verification belongs to the separately retained harness tests and resume checks.
