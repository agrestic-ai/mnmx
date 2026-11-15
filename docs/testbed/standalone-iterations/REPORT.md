# Fixed-goal harness continuation

The requested harness, corrected goals and prior experiments were committed as `d899695` and fast-forwarded into local `main`. Three additional bounded cycles then ran live Terra builders and Sol proposer/adjudicator reviews. All goals remained byte-identical to v2; every attempt and failed review was retained. No original implementation was substituted for a reconstruction.

## Comparable results

All 42 frozen artifact versions from v2–v5 were evaluated on one final corpus: 253 contract checks plus 29 admitted reviewer probes, totaling 282. Original baselines qualify at 280/282: the only exceptions are the two already documented Kanboard intended-ordering cases. Every target suite ran against a separate verified disposable copy; source artifacts and inputs remained unchanged. There were no infrastructure results.

| Series | Final checks passed | Projects passing common corpus | Projects repaired to full acceptance | Fixed case transitions | Regressed case transitions |
|---|---:|---:|---:|---:|---:|
| standalone-5-v2 | 269/282 | 1/5 | 0 | 7 | 0 |
| standalone-5-v3 | 266/282 | 1/5 | 0 | 9 | 1 |
| standalone-5-v4 | 278/282 | 2/5 | 1 | 17 | 1 |
| standalone-5-v5 | 281/282 | 4/5 | 3 | 21 | 0 |

Each series began with four projects failing this shared corpus. The final cycle repaired three of those four projects, versus zero in v2. This is observed improvement on a stronger shared test bed, not a causal estimate: fresh model outputs vary, sample size is small, and probes were selected adaptively. The expanding corpus makes contemporaneous raw pass rates incomparable without this overlay. v3 jq is still classified as interrupted after three citation failures; evaluating its frozen candidate does not rewrite that history.

The final v5 artifacts pass jq 65/65, Ninja 62/63, Memcached 52/52, Kanboard 54/54 and Mermaid 48/48. Ninja's remaining defect overwrites a generated depfile named `.ninja-rebuild-state.json` with internal state. Earlier repairs handled the filename as an output and existing input but missed this related case.

Two historical repair regressions are now visible: v3 Ninja order-only dependency propagation (fixed in its next repair), and v4 Mermaid's 80-character note containment (discovered in v5, never retroactively repaired in v4). V5 has zero measured repair regressions. A raw historical pass remains a raw pass even when later evidence invalidates broader acceptance.

## What changed

- Harness 0.3 separates bounded reviewer-evidence corrections from artifact repairs. Missing or invalid executable evidence can be corrected on the same frozen candidate; prior admissions cannot be erased. Evidence exhaustion stops with `evidence-incomplete` and preserves the builder budget. Resume appends new sealed executions. Unit tests exercise this retry path; the new live cohorts did not need an evidence-correction round.
- Harness 0.3.1 binds each structured finding to an actual goal ID, entry ID and full acceptance quote. A live Sol schema preflight passed. V3 jq's three invalid citations became zero citation failures in v4/v5, and jq then completed live repairs.
- Scope adjudication quarantines ambiguous, unsupported or original-only discrepancies. Within a run, prior goal-ambiguity findings cannot silently become explicit under unchanged goals when identified as duplicates. Semantic matching remains fallible; quarantine is not proof of absence of defects.
- `advance.mjs` carries admitted probe bytes into fresh cycles, verifies prior hashes, qualifies originals and freezes new inputs. An explicit interrupted-run exception preserves jq's failed review evidence without treating it as successful.
- A separate Mermaid calibration recognizes complete labels across adjacent SVG text siblings and rejects missing, hidden, clipped and separated fragments. Historical failures remain intact. Screenshots still show node-box overflow, so passing scoped containment checks does not establish polished visual fidelity.
- `compare.mjs` verifies frozen identities and records common-corpus repair/regression transitions without modifying source runs or launching agents.

## Preserved evidence

The three continuation cycles contain 30 artifact versions, 93 live provider sessions, 22 newly admitted probes and 29 quarantined findings. V5's initial builds all passed the original visible suites; retained probes exposed 14 additional failures. This directly demonstrates the value of persistent reviewer discoveries. The final common corpus includes the seven probes admitted before this continuation, for 29 total.

Raw final passes were v3 2/5, v4 3/5 and v5 4/5. V4 becomes 4/5 under its separately calibrated contemporaneous evaluator, but only 2/5 under all later probes. These are different measurements, retained separately.

Validation: 23 harness tests, eight preparation/comparison tests, five scope-policy tests, live Sol citation transport, browser calibration/adversarial checks, all pinned original baselines, and the 42-artifact common-corpus evaluation. The eleven preexisting unrelated workspace files remain byte-identical. Archived v1/v2 evidence remains untouched. Runtime tarballs and provenance are preserved; native/browser dependencies remain host-specific as documented.

## Next experiment

Require a repair to identify the underlying failure class and audit related public operations from the unchanged goal contract before returning. The evidence points to narrow fixes: required-parameter validation across Kanboard methods, filename collisions across Ninja inputs/outputs/depfiles, and long-label containment across Mermaid element types. Test this with paired runs and a fixed repair budget rather than adding more projects or rewriting goals to enumerate each discovered example.

Passing results remain qualified by quarantined findings and the deliberately limited functional scopes. No full-project equivalence or convergence claim is made.

See [common-corpus/comparison.json](common-corpus/comparison.json), per-series `REPORT.md`/`summary.json`, [continuation-integrity.json](continuation-integrity.json), and [Mermaid calibration](calibration/mermaid-wrapped-labels/README.md) for exact cases, logs, identities and limitations.
