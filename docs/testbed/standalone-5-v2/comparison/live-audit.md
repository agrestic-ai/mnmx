# Independent audit of live v2 probe admission and quarantine

This is a read-only audit of the completed v2 runs. It uses the preserved reviewer proposals, scope-adjudicator decisions, validation comparisons, process logs, retained-check stages, build requests and final corpus stages. It does not alter goals, tests, runtime, responses, repair feedback or scores. No findings were sent to the live builders or reviewers. All five projects were terminal at the final audit: jq, Kanboard and Memcached passed; Ninja and Mermaid exhausted their budgets.

## Executed admission and persistence checks

| Project | Evaluated candidate versions | Admitted probes | Quarantined findings | Final common-corpus scores by attempt |
|---|---:|---:|---:|---|
| jq | 3 | 2 | 6 ambiguous | 0/2 → 1/2 → 2/2 |
| Ninja | 3 | 3 | 3 ambiguous + 1 invalid probe | 0/3 → 2/3 → 2/3 |
| Memcached | 1 | 0 | 1 ambiguous | 0/0; no admitted corpus |
| Kanboard | 2 | 1 | 1 ambiguous | 0/1 → 1/1 |
| Mermaid | 3 | 1 | 6 ambiguous | 0/1 → 0/1 → 1/1 |

All **seven admitted probes** satisfy the mechanical admission rule: the exact preserved source bytes ran twice against the pinned reference and twice against the candidate, exited 0 each time, produced an exact JSON observation matching recorded stdout, and yielded **two original passes plus two candidate failures**. The audit checked all **28 admission executions**, source SHA-256 values, and the bytes of every executable copy. This verifies reproducibility of the assertion, not independent proof of its semantic correctness.

All previously admitted probe IDs appeared in every later attempt's pre-review `regressions` stage: **nine probe/attempt pairs**, each executed twice. All nine pairs passed after their corresponding repairs. There was no dropped admitted probe and no pass-to-fail transition in the final common corpus. Across that corpus, six distinct probes were repaired and one Ninja probe remained failing. The final corpus additionally replays every admitted probe on every preserved version; it contains twenty probe/version pairs, separate from the earlier pre-review feedback stages.

All **seven repair requests** were checked. Their `retainedChecks` sets equal the complete admitted corpus available before that repair. Their `reviewFindings` contain only admitted findings. Quarantined findings are absent, and the raw reviewer summary is replaced by the generic sanitized summary. This prevents ambiguous review prose from indirectly becoming repair instructions. An invalid probe can still block acceptance and consume a repair iteration, as described below.

Evidence for every admission is in the following sealed validation stages; their `proposal-*/comparison.json` files contain all repeated observations and their `source.mjs` files contain the exact assertions:

- jq: [attempt 0](../runs/jq/attempts/0/validation/execution-0000/result.json), [attempt 1](../runs/jq/attempts/1/validation/execution-0000/result.json).
- Ninja: [attempt 0](../runs/ninja/attempts/0/validation/execution-0000/result.json), [attempt 2](../runs/ninja/attempts/2/validation/execution-0000/result.json).
- Kanboard: [attempt 0](../runs/kanboard/attempts/0/validation/execution-0000/result.json).
- Mermaid: [attempt 1](../runs/mermaid/attempts/1/validation/execution-0000/result.json).

Representative persistence and feedback evidence: [jq final retained checks](../runs/jq/attempts/2/regressions/execution-0000/result.json), [jq final repair request](../runs/jq/attempts/2/build/execution-0000/request.json), [Ninja final retained checks](../runs/ninja/attempts/2/regressions/execution-0000/result.json), and [Mermaid final repair request](../runs/mermaid/attempts/2/build/execution-0000/request.json). These contain the full retained source, not just an informal reminder of previous findings.

## Semantic scope gates remain fallible

### Mermaid: the same semicolon behavior changed classification

With unchanged goals, the initial scope adjudicator classified the quoted label `Stage; review` as ambiguous because punctuation acceptance was not fully specified. The finding was correctly quarantined, and its assertion was not run by mechanical validation. On the next attempt, another scope adjudicator classified the same quoted-semicolon behavior as explicit because a semicolon is ordinary punctuation in a double-quoted label. That probe was admitted after its repeated paired execution and supplied to the final repair.

Evidence: [attempt 0 scope decision](../runs/mermaid/attempts/0/review/execution-0000/scope-response.json), [attempt 0 quarantine](../runs/mermaid/attempts/0/validation/execution-0000/proposal-000/decision.json), [attempt 1 scope decision](../runs/mermaid/attempts/1/review/execution-0000/scope-response.json), and [attempt 1 admitted comparison](../runs/mermaid/attempts/1/validation/execution-0000/proposal-000/comparison.json).

The quarantine therefore works as a per-review routing rule, but it does not persist a semantic decision across attempts. A later reviewer can propose the same behavior again and receive the opposite classification without a goal revision. This is not an executable-probe persistence failure; it is an inconsistent semantic gate. A durable quarantine ledger keyed to the behavior/requirement, with an explicit supersession rationale, would make this visible and prevent silent reversals.

### Some Mermaid quarantines identify an overspecified probe, not an ambiguous goal

Full viewport containment of ordinary note labels up to 80 characters is explicit. Several proposed probes nevertheless required the entire string in one selected DOM text element, or required both UTF-16 surrogate code units in the same text node. Those conditions can reject a valid renderer that wraps a visible string across sibling elements. The scope adjudicator quarantined these as `ambiguous` even though the underlying visibility requirement was clear.

Evidence: [attempt 0 wide-note decision](../runs/mermaid/attempts/0/review/execution-0000/scope-response.json), [attempt 1 note/Unicode decisions](../runs/mermaid/attempts/1/review/execution-0000/scope-response.json), and [attempt 2 decisions](../runs/mermaid/attempts/2/review/execution-0000/scope-response.json).

Report these as **probe overspecification / insufficient semantic evidence**, not evidence that the goal has no visibility requirement or that the candidate is correct. The single `ambiguous` category currently conflates silent requirements with faulty assertions. Quarantine is appropriate for withholding repair feedback, but the unresolved requirement still needs a better probe.

### Ninja: an original discrepancy was promoted into a missing-probe failure

The attempt-1 reviewer correctly reported that the candidate printed the literal dry-run command while the reference printed its configured description. The candidate satisfied the quoted requirement; the discrepancy was with the original. The proposal was `ambiguous`, had `probe: null`, and explicitly said the candidate satisfied the literal contract.

The scope adjudicator changed this finding to `explicit` because command printing is explicitly required. That decision established that the requirement is explicit, but did not establish that the candidate violated it. Validation then quarantined the null probe as `invalid-probe` with `blocksAcceptance: true`, making validation incomplete. This triggered a second artifact repair even though its feedback had no visible failures, no reviewer findings and only passing retained checks. Terra changed the builder report and made no implementation changes. A later fresh review found a separate real no-op defect involving an output named `__proto__`; do not confuse that legitimate final finding with the earlier routing error.

Evidence: [reviewer's original proposal](../runs/ninja/attempts/1/review/execution-0000/proposal-response.json), [scope promotion](../runs/ninja/attempts/1/review/execution-0000/scope-response.json), [blocking invalid-probe decision](../runs/ninja/attempts/1/validation/execution-0000/proposal-002/decision.json), [empty-failure repair request](../runs/ninja/attempts/2/build/execution-0000/request.json), [Terra's no-implementation-change response](../runs/ninja/attempts/2/build/execution-0000/response.json), and [final genuine probe admission](../runs/ninja/attempts/2/validation/execution-0000/result.json).

The gate should distinguish an explicit requirement from an explicit **candidate violation**, and preserve `original-defect` / `candidate-satisfies` classifications. A missing probe for a promoted finding should request reviewer correction or remain review infrastructure, not consume an implementation-repair slot with no actionable feedback. The current logs demonstrate that the quarantine did not leak the incorrect finding to Terra, but did spend an extra repair iteration.

## jq rejected review was preserved and resumed

Attempt 1's first reviewer execution combined two noncontiguous acceptance fragments into a purported exact quote. The harness rejected it with `Finding does not cite exact acceptance text`, sealed that execution, and the resumed run used a new reviewer execution. The rejected response was not hand-edited or admitted as a probe. Its source artifacts remain available alongside the successful replacement.

Evidence: [rejected response](../runs/jq/attempts/1/review/execution-0000/response.json), [error](../runs/jq/attempts/1/review/execution-0000/error.json), [preserved seal](../runs/jq/attempts/1/review/execution-0000/seal.json), and [completion pointer to execution-0001](../runs/jq/attempts/1/review/complete.json).

## Interpretation

The persistence mechanism is demonstrated: admitted checks survive repairs, are executable and hash-identified, and are replayed against preserved versions. The feedback filter is also demonstrated: all seventeen nonblocking ambiguous findings and the one blocking invalid probe stayed out of repair instructions.

The semantic acceptance decision is still model-judged. This cohort had seven explicit-to-ambiguous scope downgrades and one ambiguous-to-explicit upgrade; the latter exposed the Ninja defect above. Passing with quarantined findings means the frozen mechanical checks and admitted explicit probes passed while unresolved or invalid findings were excluded. It is not proof that every requirement is implemented. Report policy changes separately from genuine repaired probe behavior, and compare versions on the same corrected frozen suites and final admitted corpus rather than attributing all apparent success to the new harness alone.
