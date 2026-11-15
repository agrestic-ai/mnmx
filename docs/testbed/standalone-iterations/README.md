# Prepare another fixed-goal cohort cycle

`advance.mjs` prepares a new five-project series from a completed series. It does not launch builders or reviewers and never edits prior runs. It carries validated probes across fresh reconstruction cycles so a previously discovered failure is part of the next cycle's visible regression suite.

```sh
node docs/testbed/standalone-iterations/advance.mjs \
  /absolute/agrestic/docs/testbed/standalone-5-v3 \
  /absolute/agrestic/docs/testbed/standalone-5-v4
```

The prior directory must contain all five projects (`jq`, `ninja`, `memcached`, `kanboard`, `mermaid`) and terminal full harness reports in `runs/<project>/status.json`. By default every status must be `pass` or `exhausted`; `running`, `interrupted`, infrastructure failures, and missing reports are refused before the new directory is created. Terminal reports must expose `acceptedProbes`, as the persistent-probe harness does. The output must not exist and must be separate from the prior series.

## Preparation behavior

1. Verify prior input hashes when available, preferring each project's `run-input-hashes.json`, then `evidence/freeze.json`, then the run's `pins.json`. Goal and check manifests must match their full current file sets, including detecting added files. Inputs without an available manifest are explicitly labeled as unverified before-copy provenance; the new copy is still fingerprinted.
2. Copy only goal/check/public-original input directories and the cohort adapters. Do not copy live runs or stale baseline evidence as if it were current. New evidence references the preceding series and its baseline/rationale paths. Runtime package paths and hashes are referenced in `runtime/previous-runtime.json`; tarballs are not duplicated.
3. Keep goal bytes identical. Preserve all existing retained cases, then import newly admitted probe source directly from the completed report. Verify every source SHA-256 and exact goal mapping/quote. Deduplicate by probe ID and source hash, reject one ID reused with different bytes, and record duplicate admission aliases. Probe programs are not rewritten.
4. Write `retained-cases.json`, `retained-probes.json`, and the v3-compatible `retained.mjs` wrapper for every project, including empty files for projects with no probes. Add the `retained-visible` suite only when nonempty. Existing held-out suites stay unchanged. The wrapper checks source hashes, runs `node PROBE TARGET_DIRECTORY`, and requires exactly `{status,detail}`. Nonzero execution, malformed output and infrastructure errors never become successful checks.
5. Update reviewer command paths to the new adapter directory. Preserve external native/runtime paths, set `maxRepairs: 2`, and set `reviewerProbes.evidenceRetries: 2`. The helper requires fresh reconstruction configurations without an initial `source` artifact.
6. Execute every visible, retained-visible and held-out suite against the original adapter. Preserve invocation, stdout, stderr, exit metadata and parsed rows under each new project's `evidence/baselines/`. The only allowed original failures are registered Kanboard case19 in each split, representing the already documented intended-ordering invariant. Other failures, missing expected failures, infrastructure errors or changed inputs fail preparation.
7. Write fresh `evidence/freeze.json`, `run-input-hashes.json`, `config-manifest.json`, and `preparation.json`; reverify protected prior files at the end. A ready preparation has `status: "ready"`, `priorInputsUnchanged: true`, and `liveAgentsLaunched: false`.

A failure after output creation leaves `preparation.json` marked `failed` and retains every completed or partial baseline log. The helper refuses to overwrite that directory on a second invocation. Diagnose the failure and use a new output directory; do not erase or rewrite evidence to make it appear successful.

## Explicitly continuing past an interrupted prior run

An interrupted run must normally be resumed with its original runtime. If the next cycle deliberately fixes a runtime/provider defect while preserving that incomplete prior experiment, name the exception explicitly:

```sh
node docs/testbed/standalone-iterations/advance.mjs PRIOR_SERIES NEW_SERIES --allow-interrupted jq
```

The exception applies only to the named project and only to raw status `interrupted`; it never permits a `running` run. The run must have no `.lock`, no recorded process lacking an exit record that is still alive, and no process of unknown host/liveness. The helper deletes no lock and kills no prior process. Multiple explicitly authorized projects can be comma-separated or use repeated flags.

For an interrupted run, `status.json` may lack a final report. The helper then carries admissions only from completed validation rounds whose execution seals, result pointer and probe bytes verify. It does not invent a terminal verdict or use incomplete proposals. Raw interruption reason, status, failed execution/error/log paths and hashes, and `acceptanceClaimed: false` are recorded in `preparation.json` and project preceding-series evidence. Those prior artifacts remain untouched and continue to describe an unfinished run. This option starts a separate fresh series; it is not a way to mark the interrupted run successful.

## After preparation

Inspect `preparation.json`, especially expected original defects and inherited runtime dependencies. Then use the exact pinned standalone harness runtime to run each generated project config with a new output directory. The helper deliberately does not create `runs/` or dispatch models. Goals, check bytes and original adapters must remain unchanged once a live run starts.

This is a local trusted-cohort tool, not a hostile-code sandbox. Baselines execute project check programs and pinned originals using the host's process, browser and loopback permissions. Host-specific browser/native/PHP paths remain necessary. Existing probe source may refer to installed generic tooling; the helper validates identity and original behavior, not portability or arbitrary-program safety. Runtime package references require the preceding series to remain available.

Goal revisions or evaluator corrections belong in a separately prepared version, not a silent adjustment by this helper. It carries the prior fixed goal/check contract forward, apart from adding admitted visible probes and updating location metadata. New probes can still expose scope ambiguities; admission remains the responsibility of the reviewed prior run.

## Verification

```sh
node --test docs/testbed/standalone-iterations/advance.test.mjs
```

The synthetic fixtures exercise hash deduplication, byte-identical goal copies, reviewer path rewrites, empty-probe projects, original baseline execution, refusing existing output, refusing running/tampered inputs, preserving unexpected baseline failures, explicit interrupted-run carry-forward from verified sealed admissions, and refusing lock/live-process overrides. They launch no model sessions. The active v3 cohort was not copied during helper development; actual continuation is a separate authorized invocation after prior runs stop.

## Compare preserved candidates on one corpus

After the final cycle finishes:

```sh
node docs/testbed/standalone-iterations/compare.mjs \
  /absolute/agrestic/docs/testbed/standalone-5-v5 \
  /absolute/agrestic/docs/testbed/standalone-iterations/common-corpus \
  /absolute/agrestic/docs/testbed/standalone-5-v2 \
  /absolute/agrestic/docs/testbed/standalone-5-v3 \
  /absolute/agrestic/docs/testbed/standalone-5-v4 \
  /absolute/agrestic/docs/testbed/standalone-5-v5
```

The output must not exist. This checks disposable copies of every frozen artifact against the final suites and admitted probes, qualifies the corpus against originals, and retains raw logs and per-case transitions. Each suite receives a separate verified copy; source runs are never rewritten. Earlier interrupted runs retain that classification even if a separately evaluated frozen artifact passes. Shared-corpus acceptance does not erase raw failures or quarantines. No model sessions are launched by this comparison.

The v5 Mermaid evaluator calibration and its adversarial proof are recorded in `calibration/mermaid-wrapped-labels/`. It accepts complete adjacent wrapped labels; visual fidelity beyond the fixed acceptance contract remains unmeasured.
