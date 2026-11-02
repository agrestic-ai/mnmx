# Closeness checklist

Scored by a fresh judge comparing a reconstruction to the original, item by item:
1 = present and behaves as described, 0.5 = partial or differently shaped, 0 = absent.
The judge quotes the file and line that earned each score.

## Goals
1. One `goal()` definition with hold, target and judge facets that one goal can combine.
2. Measures are quantities (min/max thresholds) or checks (fixed choice), inferred or declared; a named person's approval is a mechanical measure.
3. Lifecycle states and a required next review for live goals.
4. Validation makes "can it block?" decidable from the file alone (hold needs a mechanical measure; a judge cannot gate).
5. A one-line description that leads with the hold.

## Graph and resolution
6. Two edge kinds, serves (up) and governs (down), kept distinct, with cycle detection.
7. Root-first transitive resolution of obligations.
8. Thresholds tighten only when the measure identity (definition, version, unit) matches; otherwise both stand.
9. Loosening an inherited bound is refused unless the imposer marked it open; conflicts fail loudly with the two goals named.
10. A lock hash and lockfile; loosening detectable as a diff of two resolutions.

## Evidence and verdicts
11. Attestations: content-addressed, signed, bound to the candidate state, rejected when made by the submitting actor.
12. Verdicts pass/fail/unknown; missing or crashed measures are unknown; unknown never passes.
13. Blocks are named after the goal whose bound binds.

## Records
14. One record type with prev, kind, requestId, goal, head, lock, actor, onBehalfOf, serves, why, inputs, results, signature.
15. Signing with identity-bound short-lived keys; engine co-signature; chain verification.
16. Agents must act on behalf of a named person.

## Stores
17. A store interface whose writes are append-if-unchanged, create-claim-if-absent, move-head-if-unchanged.
18. A git store using refs/records/<goal>, refs/claims/<goal>/<scope>, update-ref compare-and-swap, merge-tree for moved heads.
19. An in-memory store with the same guarantees.

## Claims
20. Claim as first-wins lock with estimate, expectation, expiry; checkpoint; release by holder or anyone after expiry.

## Submit
21. check previews; submit resolves, measures, lands and records in one path.
22. Idempotent request ids.
23. Per-goal queue; evaluation against the actual head; retry when the head moves.
24. Rejections recorded.
25. Multi-goal submit against the union of holds.
26. Break-glass by a person only, naming exactly the failing holds, with expiry and an auto-created repair goal; repair-only freeze past expiry.
27. No self-grading: measured against goals in force before the change; reload applies new goals later.
28. Observe records that re-check an unchanged head; certification states including stale.

## Series and signals
29. series per measure/version/judge; trajectory smoothing; velocity signed by direction with a robust fit and confidence interval; flat when the interval includes zero.
30. Gap and range-or-nothing forecast.
31. Noise band from re-measurements on one head; ratchet proposal only when the whole window clears the band.
32. Signals: stalled, drift, friction, sizing, calibration, follow-up.

## Judges
33. Judge definition in the goal; judgment records with judge identity; self-scoring refused; agreement between judge and operators and among operators.

## Package
34. Zero runtime deps, ESM, typed, builds to dist, tests on both stores including a real git repo.
