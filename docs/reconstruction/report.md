# Reconstruction report

Protocol: [protocol.md](protocol.md). Goals: [`goals/`](../../goals/index.ts).

## Baseline: the original against its own goals

| Hold | Result |
| --- | --- |
| api.surface | pass |
| publishable | pass |
| deps.none | pass (0) |
| build.typecheck | pass (0 errors) |
| build.tests | pass (39 ≥ 20; target 40 not yet met) |

code.story judge (fresh agent, code only): **4 / 5**, "the order of modules is
the argument". What it said keeps the original from 5: the entry point's
narrative skips `context`, `queue`, `hash`, `signing` and `stats`; it points at
the design doc instead of being it; two helpers (`landed`, `short`) are defined
once and bypassed elsewhere; `KeyRing.trust` has no callers; releasing a claim
encodes its outcome in free text that `signals` parses back; one dense
one-liner; a per-record rescan of the latest measure version; and `lock.ts`
writes a file the engine never reads.

## Iteration 1

Input: `goals/` as first written (17 goals: 5 holds, 10 statements, 1 aspire,
1 project). The agent saw nothing else. ~2,400 lines of source, ~950 of tests.

### Holds (measured by the engine)

| Hold | Result |
| --- | --- |
| api.surface | pass, after widening the measure: read/check/submit were methods on a factory-built object, and the runner only looked at class prototypes |
| publishable | pass |
| deps.none | pass (0) |
| build.typecheck | pass (0 errors) |
| build.tests | pass (45; target 40 met) |

### What the agent found ambiguous (its own report, condensed)

1. **"Accepted" governs edges**: read as "present in the goal set in force"; no two-sided handshake.
2. **"Same measure"**: identity taken as (input name, version, unit); same as the original.
3. **"submit is the only write"** vs. claims, checkpoints, observe and judgments: made submit a union over record kinds. The original exposes them as separate calls on the same record path.
4. **Three store writes** vs. releasing a claim: release became a compare-and-swap to a "released" record so the count stayed at three. The original deletes the ref if unchanged, as the design says.
5. **Merge queue**: a change whose base is no longer the head is *rejected as stale*. The original carries it onto the head with `merge-tree`; stale evidence then makes the verdict unknown.
6. **Land and record as one step**: head first, then records, retrying on chain movement. Same as the original.
7. **Expected outcome**: invented a 7-day default when none is given. The original records none.
8. **Where lifecycle and next review live**: every record carries the goal's state after it; `read` derives from the latest record. The original keeps them in the goal file, and does not yet surface a land's review as the current next review. *A gap in the original.*
9. **Break-glass**: fail or unknown both bypassable; exact set required. Same as the original.
10. **Loosening authority**: requires the imposer's own hand or an attested approval. The original only detects loosening (`loosenings`) and leaves gating it to a policy hold.
11. **Judge identity**: an engine option supplies the goals' commit. The original lets the harness pass the identity string.
12. **Noise band and ratchet arithmetic**: same choices as the original.
13. **Signals**: stalled read as "no land within 28 days"; the design defines it as a gap still open with velocity near zero. Calibration threshold and drift definition invented.
14. **Approval**: content shape invented.
15. **Owners must be people**: the design allows a role with a named decision process; the goals did not say so.
16. Left out: README, running judges, lockfile I/O (left to the harness), ancestry check between base and change.

### Judges

code.story (fresh agent, code only): **4 / 5**, the same score as the original.
What the judge said: the entry point lists twelve modules in order and claims
each exists because of the one before, and that holds for the first nine; it
breaks at the tail, where `engine` imports `series`, which imports `judges`.
Exported helpers (`judgeIdentity`, `measureKey`, `LIVE`) are re-derived by hand
in other modules. `engine.ts` is 756 of 2,390 lines and holds a graph walk, a
text renderer and the merge queue that belong in their own modules.

Closeness checklist (fresh agent, both codebases, probe scripts for the subtle
items): **31 / 34**. Full marks on 28 items; half marks on six:

| # | Item | What differed |
| --- | --- | --- |
| 9 | Loosening refused unless open | A looser governed threshold is silently absorbed to the stricter; no `open` on thresholds; no error naming both goals. |
| 13 | Blocks named after the binding goal | Blocks name the measure key; the binding goal is tracked in the resolution but never reaches the result. |
| 18, 23 | merge-tree; re-evaluate against a moved head | A change whose base is not the head is rejected as stale; nothing is carried onto the head. |
| 26 | Break-glass repair semantics | Repair is a self-declared flag that also exempts the bypassed holds, so a repair lands while still failing. |
| 33 | Self-scoring refused | The check looks on the aspire-goal's own chain, but lands live on the goals that serve it; operator judgments skip the check. |

Things it built that the original lacks: issuer-signed key certificates with
expiry; a land-time authority check on goal edits; lifecycle and next review
carried on records and visible from `read`; repair goals readable from their
override records; a runner allowlist; windowed signals rolled up every serves
edge.

### Goal changes after iteration 1

Where the reconstruction diverged because a goal was silent:

- **goal.unit**: owners may be a team or role; measure identity is (input, version, unit); results and blocks are named after the binding goal; due reviews are queryable.
- **graph**: "accepted" means present in the goal files in force; a looser governed bound is a resolution error naming both goals unless the inherited bound is open, for thresholds and choices alike.
- **submit**: a stale change is carried onto the current head (merge-tree) and that is the candidate, so stale evidence means unknown, not rejection; claims, checkpoints, observe and judgment are their own calls on the same record path; no expectation is invented; a land's expectation is the next review that read reports; a repair serves the repair goal and is checked under every hold; the engine holds a goal set in force that the harness replaces after a goal change lands.
- **records**: the certification states are named (certified, stale, failing, overridden, uncertified).
- **claims**: release deletes the ref if unchanged; a land naming its scope completes the claim.
- **git.truth**: the store's writes are enumerated with release; workspace = branch, change = commit, merge-tree for moved heads; bare or server-side repos; the memory store's state is a set of files and a change a patch.
- **judges**: the harness supplies the judge's revision; whoever landed the head, found on the chains of goals that serve the aspire-goal, may not judge it as runner or operator.
- **series**: each signal is defined in the design's words; a goal without a workspace reads series from the workspaces it governs.

Where it diverged although the goal was clear, the goal stays (a 7-day default
expectation, a `repair: true` flag).

## Iteration 2

Pending.
