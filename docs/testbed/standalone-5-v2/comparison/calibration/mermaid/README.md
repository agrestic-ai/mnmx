# Post-run Mermaid evaluator calibration

The frozen v2 heldout12 metadata allowed a combined loop prefix only for Retry, but the actual held-out label is Poll until ready. This retained a checker defect despite the corrected goal. This overlay changes only the loopLabels metadata to the actual source label and versions that case ID in both registry and data. All runner code, goals, other inputs, original runs and live inputs remain unchanged. Exact bytes and hashes are in changes.json; changes.diff shows the complete difference.

These results are a separately labeled evaluator repair, not an artifact repair or hidden feedback. Use the same overlay to rescore both old and new candidates. The live harness status and raw frozen scores must remain reported separately.

`node run.mjs LABEL TARGET_DIRECTORY` uses a fresh temporary copy of the artifact and stores immutable outputs under results/LABEL. It does not overwrite an existing label. Only held-out is rerun: the visible suite is byte-identical to the frozen v2 suite and its existing recorded results remain applicable.

Validated results: original22/22; old attempts0,1,2 each19/22 on the calibrated held-out suite. Attempt1 has no matched-case change. Attempt2 fixes quoted-arrow parsing case19 but regresses malformed-bracket case14. The calibrated label case passes all four artifacts. `summary.json` records the matrix; results/* retains raw output and identities.
