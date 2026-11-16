# Paired Ninja repair experiment

Both arms imported the identical preserved v5 final Ninja artifact, with no initial builder, and used fixed goals/checks, live Terra repairs, independent Sol reviews, harness 0.4.0 and at most two repairs. The only intended configuration difference was `repairStrategy`. Repairs are coached, not goals-only reconstructions. The source files and archive identities are preserved in `paired-protocol.json` and the comparison.

## Results on the same corpus

The shared corpus combines 63 frozen contract/retained checks with three admitted probes from the union of both arms. The pinned original passes 66/66. Every suite and every individual retained/new probe ran against its own disposable verified target copy. There were no infrastructure results, and all source inputs/runs remained unchanged.

| Arm | Raw result | Repairs | Common initial | Common final | Fixed cases | Regressions |
|---|---|---:|---:|---:|---:|---:|
| targeted | pass | 1 | 62/66 | 65/66 | 3 | 0 |
| failure-class | exhausted | 2 | 62/66 | 64/66 | 2 | 0 |

Neither final artifact passes the shared corpus. Targeted repaired the generated-depfile state collision and both trailing-slash directory-resolution variants, but fails the 6,000-node phony-chain case discovered by the other arm. Failure-class repaired the state collision and the deep graph but still fails both trailing-slash variants. The raw targeted pass is preserved; later union evidence is recorded separately.

This pair does not demonstrate that failure-class guidance improves repairs. It also cannot establish that the strategy worsens them: independent reviews discovered different cases, feedback and repair opportunities differed, and there is only one source pair with stochastic model outputs. The two trailing-slash cases are related observations, not independent statistical samples.

## Live reviewer-evidence correction

The failure-class arm's initial review required two evidence-only correction rounds, all against the same frozen initial artifact. Round 0 quarantined three findings, including one blocking null probe; round 1 retained one blocking null probe; round 2 supplied executable evidence, which failed on the original and was quarantined as `original-failed`. Evidence then became complete with zero new admissions. No artifact repair was spent during those rounds; the first builder execution was attempt 1, after evidence completion.

The disputed scenario is a retry after a failed rebuild overwrote a previously successful output. The acceptance sentence forbids recording failed commands as successful/up-to-date. The reviewer assertion additionally requires retrying this prior-success overwrite sequence. Both targets skipped the retry; this alone does not establish an original defect or resolve the contract interpretation. The claim remains quarantined, with no correctness or repair-success credit.

`live-evidence-correction-proof.json` records the initial artifact hash, identical candidate file hashes across rounds, blocking reasons, counts, provider IDs and supplemental observed filesystem ordering. This is live proof that evidence correction can complete without consuming the artifact repair budget, not proof that the disputed candidate behavior is correct. The strategy applies only to repair requests, so it did not cause these earlier review retries.

## Diagnostic repair reports

Failure-class repair 1 described a state-path collision class and audits of expanded depfile paths, alternate state names, dry runs, failure handling and incremental behavior. Repair 2 described recursive traversal stack exhaustion and a shared iterative traversal audit across graph validation, scheduling, discovered dependencies and parallel execution. These are builder-authored claims, not trusted acceptance evidence; independent checks establish only the measured fixes above.

Both reports explicitly said earlier retained seed probe scripts were unavailable, so they could not rerun those scripts. The harness still executed all retained checks independently. This exposes a feedback-delivery limitation: repair instructions request regression self-checks, but prior-cycle visible seed sources were not included in the repair request. It motivates an explicit, hash-bound visible-probe allowlist, without exposing held-out checks or quarantined claims.

Validation: two synthetic comparison tests pass (deduplication, metrics, identical-source verification, source preservation, nonterminal rejection, seal tampering and output overwrite refusal), original 66/66 baseline, and all five frozen artifacts on the shared corpus. Provider sessions are recorded in `provider-sessions.json`. No convergence or full Ninja compatibility is claimed.

To reproduce into a new output directory, using the recorded native runtime dependencies:

```sh
node docs/testbed/standalone-paired-repairs-v1/compare.mjs \
  docs/testbed/standalone-paired-repairs-v1 \
  docs/testbed/standalone-paired-repairs-v1/common-corpus-rerun
```
