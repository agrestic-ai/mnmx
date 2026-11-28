# Standalone reconstruction harness

`@mnmx/harness` runs a plan → build → check → review → repair sequence from a project
configuration. It launches the configured orchestrator, builder, and reviewer executables
itself, retains attempts and process evidence, and resumes interrupted runs.
It is separate from `@mnmx/engine`'s `mnmx read/check/submit` CLI and from
the historical filesystem-handoff drivers in `scripts/testbed`.

The package source and detailed runtime contract are in
[`packages/harness`](../packages/harness). This repository does not imply that
a registry release already exists. For local distribution, install a packed
harness and engine release into the target repository, following the package's
README. The target needs Node.js 22.18+ and the selected agent runtime.

## Try the external regexparam proof

From this checkout, with the agent runtime authenticated:

```sh
node scripts/harness-proof.mjs /tmp/my-regexparam-replay
```

Choose a nonexistent directory outside this checkout. The command builds and
packs both local packages, installs them into a separate Git repository, checks
the pinned original, and starts the installed harness there. It makes live agent
calls; it does not replay saved model responses. Add `--repair` to begin with
the preserved historical failed artifact and request a new live repair, or
`--setup-only` to install the example without launching agents. See the
[example contract](../packages/harness/examples/regexparam/README.md).

The [executed proof and preserved evidence](testbed/standalone/results.md) show
automatic live repairs and resume verification. Both recorded runs repaired the
registered failure without regressions, but reached their review budget with an
unresolved Unicode finding; they are not reported as fully accepted artifacts.

## Run from another project

Install the harness into that project's dependencies. Choose `codex`, `pi`, or `claude`
independently for each role. Install and authenticate the corresponding CLIs.
The harness launches a fresh session for each stage. Other runtimes can
implement the command adapter contract.

Prepare a source-free goals bundle, independent visible and held-out probes,
and a config. Paths inside the config resolve relative to the config file.
Then, from the target project:

```sh
npx --no-install mnmx-harness run reconstruction/harness.json --output reconstruction/runs/first
```

The output directory must be new. The harness performs the bounded live sequence
and evaluates the preserved artifacts with held-out checks afterward. To inspect
or continue that run:

```sh
npx --no-install mnmx-harness status reconstruction/runs/first
npx --no-install mnmx-harness resume reconstruction/runs/first
npx --no-install mnmx-harness report reconstruction/runs/first
```

After a separate compatibility evaluation, attach its target summary with
`mnmx-harness attach-diagnostics RUN_DIRECTORY SUITE TARGET_SUMMARY.json`.
The status and report commands show the final gate verdict, supplemental failures
and infrastructure outcomes together. Each attempt retains its own measurements.
See the [input format and reporting rules](../packages/harness/README.md#reporting-supplemental-compatibility-results).

Use a new run when changing goals or registered cases. Preserve failed outcomes
instead of editing histories. A provider or infrastructure failure is not a
product failure; inspect the retained logs before resuming. Resume must use the
run's saved inputs and completed evidence, not a reconstructed chat history.

## Produce goals from an existing project

The shipped [`goal-replay` skill](../skills/goal-replay/SKILL.md) provides the
workflow and a [portable config example](../skills/goal-replay/references/standalone.md).
Copy the whole skill directory, including references, into your agent host's
skill directory. A useful request is:

> Use goal-replay to capture this project's public behavior as reproducible
> goals. Prepare visible and held-out checks, validate them against the pinned
> original, and configure the standalone harness. Then run a fresh build with
> at most two feedback-assisted repairs, keeping goals fixed.

The resulting builder bundle should specify functional outcomes and public
contracts, not reproduce source files or internal architecture. The evaluator
area retains source citations, intended-versus-observed behavior, the original
pin, baseline results, and independent probes. A compatibility slice needs
explicit exclusions; a large test count does not establish full equivalence.

## Evidence boundaries

The orchestrator plans from the requirements. The builder implements the plan directly
by default. With `agents.builder.subagents` enabled, the orchestrator manages
implementation and assigns edits to workers using the builder model. Repairs receive visible check
failures and scoped reviewer findings. Held-out results are measured after the
live sequence and do not feed those repairs. Every attempt remains available
for same-case repair and regression comparisons.

The default local execution model is trusted and uses instruction-based
separation. It does not enforce filesystem read isolation or make candidate
code safe to execute. A stricter deployment needs an isolated command adapter
and check environment. Model names in config express requests; retained process
evidence establishes what was actually launched. Neither a self-reported model
name nor passing a finite suite proves general behavioral equivalence.

## Retain reviewer probes and quarantine ambiguity

Harness 0.2 adds optional executable reviewer probes. Give the original and the
candidate the same public launch interface, then add this to the configuration:

```json
{
  "reviewerProbes": {
    "original": "./original-adapter",
    "timeoutMs": 60000,
    "repetitions": 2
  }
}
```

A review request supplies `probes`, `reference`, and `persistentResults`.
Findings additionally identify `classification` (`explicit`, `ambiguous`, or
`out-of-scope`) and a relative `.mjs` probe filename, or `null`. The executable
accepts a target directory as its first argument and prints one JSON object
with `status` (`pass`, `fail`, or `infrastructure`) and `detail`. It must use the
target's public interface, avoid target writes, and manage scratch state outside
that directory. See the package README for the complete contract.

The harness admits only explicitly scoped findings whose unchanged executable
repeatedly passes against the pinned original and fails against the candidate.
It retains the script, observations and identity in sealed stages. Every later
candidate must pass all admitted probes, regardless of the next reviewer's
verdict. After live repairs finish, the full corpus runs against every frozen
version for comparable regression measurements.

Ambiguous, out-of-scope, original-failing and unreproduced findings are retained
in quarantine and excluded from builder feedback. Broken or flaky explicit
probes cannot yield clean acceptance. Reports expose raw versus effective review
verdicts, accepted probes, quarantines, and matched-probe transitions. A pass
with quarantines is qualified acceptance, not a claim that every concern was
resolved. Classification is a semantic judgment: integrations can use a
separate scope adjudicator, as the [five-project rerun](testbed/standalone-5-v2/protocol.md)
does. Executable validation alone cannot prove that an assertion follows from
a goal.

Runs without `reviewerProbes` retain the original review protocol. Use the
runtime package and frozen input files recorded by a saved run when resuming;
do not upgrade its runtime in place. Agent-written probes are trusted local
programs, not an adversarial-code sandbox.

### Correct reviewer evidence without rebuilding

Harness 0.3 adds `reviewerProbes.evidenceRetries` (default `2`). When an explicitly
scoped probe is missing, malformed, flaky or unavailable, the harness asks a
fresh reviewer to correct that evidence on the **same frozen candidate**. These
rounds do not consume `maxRepairs`, and earlier admitted probes cannot be erased
by a later reviewer returning pass.

Correction requests include `evidenceRound`, `evidenceFeedback`,
`priorAcceptedProbes`, and `priorQuarantines`. The histories are reviewer-only;
quarantined claims still do not enter builder feedback. Every correction has a
separate sealed `evidence-review-N` and `evidence-validation-N` stage, followed
by an aggregate `evidence` stage. Reports retain each round and retry count.

If the bounded evidence budget is exhausted, the run stops as
`evidence-incomplete` with `EVIDENCE_INCOMPLETE` and CLI exit 2, leaving the
candidate and builder repair budget intact. After inspecting the retained
error, `resume` starts another bounded evidence-correction batch. It does not
rewrite prior responses or silently treat unavailable evidence as a pass.

Harness 0.3.1 also generates a review output schema from the frozen acceptance
entries. Each finding must use a matching goal ID, entry ID, and full acceptance
quote. This prevents built-in structured-output reviewers from citing descriptive
README prose as an acceptance requirement. Command adapters receive the same
schema and should pass it to their provider; the runtime still validates every
response. Empty guidance goals are excluded from the citation choices.

### Repair related failures under the same contract

Harness 0.4 adds optional `repairStrategy: "failure-class"` (default:
`"targeted"`). Only repair requests receive the broader guidance: identify the
cause, cite related acceptance entries, audit sibling operations and boundaries,
fix the cause, and rerun earlier checks plus goal-derived sibling checks. The
builder writes `REPAIR-REPORT.md` with executed evidence and limitations. This
report is diagnostic, not a new acceptance gate. Initial builds, reviewers,
held-out isolation, and the repair budget are unchanged. The selected strategy
is bound to the repair request and recorded in provenance and reports.

To compare strategies from a shared failure, configure both runs with `source`
pointing at the same frozen artifact and separate output directories. Source
mode imports and checks that artifact before launching repairs; it is a coached
repair comparison, not a fresh goals-only reconstruction. Independent reviewer
findings and model randomness may still differ between arms.

Harness 0.4.1 can also supply inherited visible probes to repairs through an
explicit `repairChecks` array. Each entry contains `id`, `goalId`, `entryId`,
`file` (relative to `checks.root`) and `sha256`. The ID and mapping must belong
to a registered visible case, and the file bytes must match the hash. Passed
and failing sources join repair feedback; initial builders and reviewers do not
receive these sources. Only deliberately authored standalone visible programs
belong in this allowlist; this is not an automatic dependency scanner or an
adversarial secrecy boundary.

Optional `repairNetworkAccess: true` adds the Codex network-access setting only
to repair sessions, allowing local HTTP/browser checks. It enables network
access generally, not a loopback-only restriction. It defaults to false, is
recorded in the bound request/provenance, and does not change initial build or
review sessions. Command adapters receive the flag but manage their own
execution policy. Independent harness checks remain the acceptance authority.

Harness 0.4.2 materializes retained repair programs and a manifest of exact
commands inside the repair workspace. `repairCheckManifest` identifies that
manifest and its digest; each `retainedChecks` item also has a path and command.
Program filenames do not derive from untrusted case IDs. The harness verifies
the entire materialized directory after the agent returns and rejects any
mutation. Initial builds and reviews receive no such directory. This avoids
requiring builders to copy inline source before executing regression checks.

## Persistent scope history

Harness 0.5.1 adds opt-in `scopeLedger: true` or `{file, sha256}`. It binds reviewer
interpretations to the unchanged goal bundle and explicit expectation identities,
exports sealed decisions with `scope-export`, and carries them into fresh runs.
A conflicting scope interpretation stays quarantined until a separately reviewed
input revision is imported. Initial builders never receive the history. Reports
separate observed gate acceptance from unresolved scope; a passing run is not a
convergence claim.

Use `scope-revise` to append a reviewed decision to a new ledger file, not to alter
an old run. This CLI records provenance but does not authenticate the reviewer or
automatically resolve requirements. Existing configurations remain compatible.
The cohort helper carries enabled history and rejects conflicting retained gates;
legacy cohorts require an explicit mapping/migration before opting in. See the
[configuration, review contract, commands and trust boundaries](../packages/harness/README.md#carry-scope-decisions-between-runs-opt-in).

Pending scope conflicts survive later observations and same-disposition reviews;
only a linked reviewed revision clears them. Version 0.5.1 fixes the earlier
0.5.0 implementation, whose preserved proof remains historical evidence.
