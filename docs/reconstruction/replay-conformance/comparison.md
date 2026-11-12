# Continued replay comparison

User scope: “Package conformance; report pilot milestones separately”. No arbitrary cycle cap. Full package conformance with executed evidence must be followed by another fresh unchanged-input pass; passing only the old suite is insufficient.

| Cycle | Input relationship | Trusted holds | Stable42 | Total-work K | Causal shipped-test evidence | Decision |
|---|---|---|---|---|---|---|
| 13 (prior) | Series default-selection clarification | 16pass | 42pass | No new K matrix; historical scans found | tests.faithful3 inspection/tag gaps | Not converged |
| 14 | code.cost/tests.faithful evidence/scope clarified; other contracts unchanged | 16pass with documented trusted reporter adapter | 42pass | K01–K07 pass; Memory/Git64/256/1024/4096, prefix-regression positive control | 36 executable faults:27 credited kills,8 confirmed observable survivors,1 noncredited contract check | Clear faithfulness failure; full evidence reproduced with documented sequential recovery; unchanged15 dispatched |
| 15 | Goals byte-identical14 | Original baseline16pass; candidate pending | Pending | Pending | Pending | Paused by user; partial replacement build preserved, not yet frozen/evaluated |

Original stable baseline remains39pass with X10/X11/X24 defects; it is evidence, not an oracle. Original K/F additional cases are explicitly untested. Candidate14 addresses baseline behavioral defects and shows materially improved warmed cost behavior;8 causal survivors prevent conformance. No goal weakening or implementation repair is credited. Quality scores remain independent evaluator judgments, not runs of the pinned judge. Full per-cycle evidence lives in iteration directories; authoritative recovery state is status.json.

User paused further work to reflect on behavioral reconstruction rather than 1:1 recreation. See status.json and iteration-15/pause.json. No further replay should proceed without a resume request.
