# Live cohort: results and interpretation

The live coordinator dispatched fresh `gpt-6.1-terra` builders and
`gpt-6.1-sol` reviewers through the harness. No recorded patches or simulated
model responses were used. All goal bundles and registered cases stayed fixed;
every attempt, prompt, response, artifact, probe result and review was preserved.

| Track | Initial fixed checks | Final acceptance | Actual fixed-case repair successes | Preserved attempts | Fixed-case regressions |
| --- | --- | --- | --- | --- | --- |
| 20 fresh builds | 20/20 projects pass | 20/20 pass checks and review | 0 needed | 22 | 0 |
| Two preserved failed builds | 0/2 projects pass | 2/2 pass checks and review | 2/2, one repair each | 4 | 0 |

The tracks are separate: the recovery results are not counted as fresh
reconstruction successes. Counts concern these scoped suites, not universal
project correctness.

## Fresh-build cohort

The [20-project matrix](series-1/results.md) and [machine-readable transitions](series-1/summary.json)
show all initial and final cases. Each project was built from its requirements in
an empty workspace. Terra and Sol agents used separate fresh contexts, with
several independent projects sharing each batch context.

Sol initially rejected qss and regexparam for behaviors their READMEs explicitly
exclude: prototype-like query keys and escaping arbitrary static regex
metacharacters. Those reviews and their evidence remain untouched. A fresh Terra
handoff confirmed that no artifact edits were appropriate, followed by a fresh
Sol review accepting the byte-identical artifacts. These are **two reviewer
false-positive corrections**, not code repair successes. The other 18 projects
were accepted on their first review.

The [independent primary audit](series-1/primary-audit.md) verified original
preservation, fixed input identities, archived candidates and evidence, and
request/response bindings. It independently reran five representative final
artifacts. Registered cases remained pass → pass in the two corrective attempts.

## Preserved-failure recovery

Because the fresh builds needed no case-driven repairs, a separate recovery track
started from the exact archived failing p-map cycle-1 and regexparam cycle-2
artifacts. Terra copied those seeds unchanged; the driver and fresh Sol reviewer
reproduced each failure before issuing repair feedback.

- **p-map:** aggregation dropped an `undefined` rejection. The live repair
  retains arbitrary rejection reasons; the same failing E03 now passes.
- **regexparam:** missing dynamic route segments left an unwanted trailing slash.
  The live repair removes omitted segments while retaining explicit trailing slashes;
  the same failing C10 now passes.

Both final artifacts pass all 14 registered cases each, plus independent nearby
checks. All other registered IDs remain pass → pass. See the
[recovery matrix](recovery-1/results.md), [transitions](recovery-1/summary.json), and
per-project `run/attempt-1/review/` reports. Those results came from new live
repairs, not replaying the previously recorded regexparam patch.

## Integrity, provenance and limits

- Each series has `cohort.json` input manifests, `dispatch-journal.json` actual
  tool dispatch records, and `run-manifests.json` sealed complete histories.
  `live-suite report` verifies seals and refuses changed history.
- Agent response model names are not cryptographic model attestation. The journal
  records actual coordinator tool dispatches; isolation is instructional on a
  shared filesystem. The coordinator remains necessary to dispatch filesystem
  handoffs; the Node CLI does not independently invoke model providers.
- Reviewer judgments and mechanical Agrestic checks remain separate. Reviewers
  can make scope errors; the two preserved corrections show why citing a goal ID
  alone does not prove a valid requirement violation.
- The executed version's `driver.json.repairSuccess` meant recovery of combined
  acceptance and included reviewer-only corrections. Aggregate reports distinguish
  real fixed-case repairs from unchanged-artifact review corrections. The current
  driver uses explicit `acceptanceRecovery`, `fixedCaseRepairSuccess`, and
  `reviewOnlyRecovery` fields. Exact executed driver sources are retained under
  each series' `driver-source/`; historical records were not rewritten.
- Each project allowed at most two repairs; both actual repairs used one. A
  bounded passing run is evidence for the observed behavior, not convergence or
  completeness over every possible input.
