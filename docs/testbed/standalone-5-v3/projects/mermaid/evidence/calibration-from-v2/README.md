# Rendered-marker calibration (second independent overlay)

The frozen v2 evaluator counted only explicit `marker-end` attributes, ignoring arrows whose SVG marker was applied through CSS. The v2 initial artifact used CSS `.edge { marker-end:url(#arrow) }`; adding duplicate attributes is not a functional repair. This overlay inherits the prior loop-label calibration and separately changes edge counting to the computed `markerEnd` style on SVG paths, lines and polylines outside defs. Counted elements must have positive path length, finite nonzero geometry, and visible/nonzero-opacity ancestor styles. Both CSS and presentation attributes are accepted. It still evaluates marker-based arrowheads; it is not a general computer-vision detector of every possible manually drawn arrow representation.

All affected case IDs are versioned with `-calibrated-markers`; the heldout loop case also retains its prior calibrated version. changes.json/diff record every changed byte identity and ID mapping. All live inputs, runs, goals, prior overlay and prior evidence remain untouched. These results are excluded from live feedback and reported separately as a common semantic comparison.

Run `node run.mjs LABEL TARGET_DIRECTORY` to evaluate both splits using an immutable temporary copy. New labels only; existing result directories cannot be overwritten.

## Common measured matrix

| Artifact | Visible | Held-out |
|---|---:|---:|
| Pinned original |22/22|22/22|
| v1 initial |18/22|19/22|
| v1 repair1 |18/22|19/22|
| v1 repair2 |19/22|19/22|
| v2 initial |22/22|22/22|
| v2 repair1 |22/22|22/22|
| v2 repair2 |22/22|22/22|

All processes exited0 and all source/copy hashes remained unchanged. The original and every v2 artifact pass all44 calibrated checks. Therefore no functional improvement between v2 attempts is demonstrated by this common suite: counting CSS markers makes the initial version green before duplicate marker attributes were added. The frozen raw statuses remain intact and must be separately qualified.

The v1 final-versus-initial changes remain: quoted-arrow parsing and visible note layout improve; malformed-bracket rejection regresses. The prior false held-out loop-label repair is absent with the inherited calibration. Full matrices and matched-ID transitions are in summary.json.

These finite checks do not establish universal rendering compatibility, full grammar coverage, or adjudicator consistency. New scope decisions or quarantined DOM-shape probes cannot be treated as proven functionality merely because this calibrated suite is green. In particular, persistent-probe effectiveness must be assessed from its own validation evidence, not inferred from cosmetic marker changes.
