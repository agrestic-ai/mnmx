# Repair report

## Failure class and scope

The common text wrapper attempted to reassign a `const` loop variable when a word exceeded the wrapping width, rejecting valid diagrams. Its UTF-16 slicing also risked splitting surrogate pairs at a line boundary. Both reported failures share this path: `mermaid-renderer` / `direction` requires long labels to remain visible in directional chains, and `mermaid-renderer` / `flow` requires ordinary Unicode labels to be retained.

Changed the loop binding to allow consuming a word and split long words by Unicode code points. The shared wrapper is also used by `mermaid-renderer` / `sequence` messages and `mermaid-renderer` / `notes` notes and loop labels. Audited those paths as well as independent subsequent renders after rejection (`mermaid-renderer` / `errors`, `isolation`). No new grammar is implied by this repair.

## Executed evidence

- Executed every `checks[].command` from `repair-checks/manifest.json` using Node `spawnSync`, with the artifact path from the manifest. All six exited 0 and reported `pass`: `0000-6c6cd58958908828.mjs`, `0001-356cecbe488cb1e0.mjs`, `0002-607b308727c190cd.mjs`, `0003-93cdf72e76969aab.mjs`, `0004-1b46360ac56edf06.mjs`, and `0005-1da48de93b50bda0.mjs`.
- Executed an inline Node VM assertion against `artifact/renderer.js`: 80-code-point unbroken labels including an emoji in LR, RL, TB and BT chains retained their text and had ordered centers; long sequence message, note and loop text was retained; malformed bracket input rejected and a later valid render succeeded. Result: pass. This checks generated markup and coordinates, not browser-measured bounds.

## Limitations

The supplied browser probes cover viewport visibility for their specific examples; the additional VM assertions do not independently measure visual bounds. No claim is made about excluded Mermaid syntax or features.
