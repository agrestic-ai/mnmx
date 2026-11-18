# @agrestic/harness

A standalone, resumable build → check → review → repair runner. It launches
builders and reviewers automatically, freezes the requirements and checks,
preserves every candidate and agent execution, and measures held-out behavior
after the live repair sequence ends. No chat coordinator is required.

This package is separate from `@agrestic/engine`. The engine's `agrestic`
read/check/submit CLI operates a project-supplied engine; `agrestic-harness`
executes reconstruction work and independent checks. This runner calls
`Engine.check` with candidate-bound evidence. It does not merge or deploy a
candidate, or claim a passing finite suite establishes complete equivalence.

## Install locally

Requires Node.js 22.18+, `tar`, and an agent runtime. The Codex adapter requires
an installed, authenticated `codex` executable with access to the configured
models. The package is not claimed to be published to npm.

Build and pack from the Agrestic checkout:

```sh
npm ci
npm run build
mkdir -p /tmp/agrestic-packages
npm pack --ignore-scripts --pack-destination /tmp/agrestic-packages
npm pack ./packages/harness --ignore-scripts --pack-destination /tmp/agrestic-packages
```

Then install both actual generated tarballs from another project:

```sh
cd /path/to/your-project
npm install --save-dev /tmp/agrestic-packages/agrestic-engine-0.1.0.tgz /tmp/agrestic-packages/agrestic-harness-0.5.1.tgz
npx --no-install agrestic-harness --help
```

Use the filenames printed by `npm pack` if the versions differ. Installing both
tarballs supplies the engine dependency locally without assuming a registry
release. Once installed, the harness runs from the target project; it does not
import source files from the Agrestic checkout.

The shipped [regexparam example](examples/regexparam/README.md) includes a fixed
goals bundle, independent visible/held-out checks, a pinned original baseline,
and a preserved failed reconstruction for a live repair demonstration. From an
Agrestic checkout, `node scripts/harness-proof.mjs /tmp/new-regexparam-project`
packages, installs, and runs that example in a new external Git repository with
one command. The target directory must not already exist. Add `--repair` to
start from the preserved failure instead of a fresh build.

## Project configuration

Create a source-free `goals/` directory with `goals.json` and a README explaining
public interfaces, artifact entrypoints, runtime requirements, scope, and
exclusions. Keep the original source, tests, and evidence map outside the
builder bundle. Goals should describe observable functionality and contracts;
they should not dictate internal architecture unnecessarily.

`goals.json` is an array of Agrestic goal specifications. Every acceptance goal
needs entries in its `acceptance` object. Existing organizational-context bundles
may include `submission.json` with `version`, `contextParent`, and
`guidanceGoals`; guidance cannot hide measured requirements. The aggregate ID
`harness.aggregate` is reserved.

Save a JSON config such as `reconstruction/harness.json`:

```json
{
  "version": 1,
  "bundle": "./goals",
  "checks": {
    "root": "./checks",
    "visible": [{
      "id": "visible",
      "cases": "visible-cases.json",
      "command": ["{node}", "{checks}/visible.mjs", "{candidate}"]
    }],
    "heldout": [{
      "id": "heldout",
      "cases": "heldout-cases.json",
      "command": ["{node}", "{checks}/heldout.mjs", "{candidate}"]
    }]
  },
  "agents": {
    "builder": {"type": "codex", "model": "gpt-6.1-terra"},
    "reviewer": {"type": "codex", "model": "gpt-6.1-sol"}
  },
  "maxRepairs": 2,
  "agentTimeoutMs": 1200000,
  "checkTimeoutMs": 30000
}
```

`bundle`, `checks.root`, and optional `source` paths resolve relative to the
config file. Registry `cases` paths resolve inside `checks.root`. Command
arguments are argv arrays, not shell strings. Check substitutions are `{node}`,
`{checks}`, and `{candidate}`. Use an executable on PATH or an absolute executable
path; arbitrary command arguments are not automatically resolved relative to
the config. Inputs must be materialized directory trees without symlinks.

Without `source`, the first builder starts with an empty artifact directory.
Set `"source": "./failed-artifact"` to check and review an existing artifact
first, then request live repairs if needed. That mode is a repair experiment,
not a fresh goals-only reconstruction. `maxRepairs: 2` permits up to three
completed candidate attempts. Provider retries within an interrupted stage are
preserved as separate executions, not silently counted as new candidate repairs.

### Repair strategy

`repairStrategy` defaults to `"targeted"`, preserving the existing repair guidance.
Set `"repairStrategy": "failure-class"` to ask each repair builder to identify
the underlying cause, audit related public behavior against cited acceptance
entries, make a general fix, and run earlier passing and self-authored sibling
checks. It requests an artifact `REPAIR-REPORT.md` recording scope, changes,
executed checks/results and limitations. The report is diagnostic evidence;
its existence or self-reported success does not change acceptance.

The strategy applies only to coached repair requests. Initial goals-only builds
and independent reviews receive no strategy instructions. It adds no original
source, withheld scenarios, or quarantined finding content to builder feedback.
Both built-in and command adapters receive the strategy and complete instructions
in the request bound by `requestHash`; provider provenance and the final report
record the selected strategy. `maxRepairs` and all acceptance checks are unchanged.
Only `targeted` and `failure-class` are accepted. Configuration is pinned: change
strategy in a new run, never inside an existing run. Continue old saved runs using
their recorded runtime package, without upgrading that package in place.

For a paired repair experiment, point two fresh configurations with different
strategies at the same preserved `source` artifact and use separate output paths.
This supplies a common starting failure; it does not turn coached repairs into
independent goals-only rebuilds or make self-authored checks authoritative.

### Deliver selected visible probes to repairs

`repairChecks` is an optional explicit allowlist of standalone visible probes:

```json
{
  "repairChecks": [{
    "id": "visible-regression-1",
    "goalId": "route.parse",
    "entryId": "optional",
    "file": "repair-probes/optional.mjs",
    "sha256": "<64 lowercase hexadecimal SHA-256 characters of exact file bytes>"
  }],
  "repairNetworkAccess": false
}
```

Each ID must already be registered in a visible suite with the same goal/entry
mapping. File paths resolve inside `checks.root`; escaping paths, unknown or
held-out IDs, duplicate IDs, extra fields and hash mismatches are rejected.
Only explicitly allowlisted source files are read into repair feedback. Both
passing and failing cases appear in `feedback.retainedChecks`, with exact source,
SHA-256, observed `status` and `failing` flag, alongside newly admitted probes.
IDs are deduplicated; conflicting source/mapping reuse is rejected. These should
be self-contained programs using the same `node PROBE.mjs TARGET_DIRECTORY`
public-interface contract as reviewer probes. The harness does not infer safe
imports or automatically expose neighboring files.

Harness 0.4.2 materializes all delivered `feedback.retainedChecks` sources
(both allowlisted visible seeds and admitted reviewer probes) as executable files
in a sibling `repair-checks/` directory outside the editable artifact. Each entry
keeps its inline `source` and adds `sha256`, absolute `path`, and a ready-to-run
`command` array: `[nodeExecutable, probePath, artifactDirectory]`. File names use
an index and source digest, never raw case IDs. `repairCheckManifest` records the
manifest path, digest, and complete directory identity; these fields and commands
are bound by the request hash. The manifest maps every executable to its case ID,
goal ID, entry ID, exact source hash, prior status and executable command. A builder
can read this one in-workspace manifest and loop over `checks[].command` without
copying inline programs or opening the request file outside its workspace.

Repair instructions explicitly request running these commands and reporting
actual results or execution failures. The harness verifies the entire check
directory after the agent returns and rejects additions, deletions or mutations
before accepting output. Failed executions and partial artifacts stay preserved;
resume creates a fresh execution and pristine check files. No materialized checks
are created for initial builds, reviews, or repairs with no retained checks.
Self-check execution remains a builder responsibility and does not substitute for
independent frozen-artifact acceptance. Changing or fabricating a self-check
report cannot turn a failed independent check into a pass.

Initial builders and reviewers receive no allowlisted source through this
option. Quarantined findings remain excluded. Configuration and authored probe
files are trusted input, not a hostile-code information-flow boundary: authors
must not put private scenarios into a file they explicitly allowlist. Exact hashes
bind the delivered source to the configured file bytes. Existing behavior is
unchanged when `repairChecks` is absent.

`repairNetworkAccess` defaults to `false` and must be boolean. Opting in adds
`-c sandbox_workspace_write.network_access=true` only to built-in Codex **repair**
invocations, enabling server/browser checks that need local sockets. This permits
broader network access, not only loopback. Initial builds and reviewer permission
settings are unchanged. Repair requests and provenance record the flag; command
adapters receive it as a request field but enforce their own execution policy.
Instruction-only read isolation remains unchanged. It adds no acceptance
requirements, does not expose withheld checks, and does not change the repair
budget. Use a new frozen run to change either option.

Visible suites are required. Held-out suites are optional, but each configured
split must cover every acceptance entry. Suite IDs and all case IDs must be
unique, including across the two splits. Register cases as a JSON array:

```json
[{
  "id": "C01",
  "goalId": "route.parse",
  "entryId": "optional",
  "scenario": "The final optional parameter is absent.",
  "expected": "The route still matches."
}]
```

Probe commands execute a fresh copy of the frozen candidate and print exactly
one JSON array to stdout. Put diagnostics on stderr. Each result must identify
its registered `id`, `goalId`, and `entryId`, and include `status` and a string
`detail`. Supported statuses are `pass`, `fail`, `inspection`, `unsupported`,
`ambiguous`, `untested`, and `infrastructure`; only `pass` demonstrates acceptance.
A nonzero probe exit, malformed result, or `infrastructure` row interrupts the
run instead of coaching a repair for a product defect. Probes must leave the
candidate unchanged; write temporary evaluation output outside its directory.
Validate both splits against the pinned original before starting a live run.

## Run and resume

From the target project:

```sh
npx --no-install agrestic-harness run reconstruction/harness.json --output reconstruction/runs/first
npx --no-install agrestic-harness status reconstruction/runs/first
npx --no-install agrestic-harness resume reconstruction/runs/first
npx --no-install agrestic-harness report reconstruction/runs/first
```

The output path resolves from the current working directory and must be new.
`run` dispatches agents, evaluates visible checks, obtains an independent review,
and repeats within the repair budget. Repairs receive visible failure details
and scoped review findings. Held-out checks run against every preserved attempt
only after the live sequence terminates; held-out results never enter feedback.
Final acceptance requires the final candidate's visible checks, review, and any
configured held-out checks to pass.

`resume` verifies inputs and completed evidence, reuses completed stages, and
starts a new execution for an incomplete stage. Failed and interrupted execution
directories remain preserved. A still-running previous child process or another
active runner prevents a competing resume. Do not edit state files or remove a
lock to bypass those checks. An interruption during a model call can require a
new billable call; the runtime does not claim exactly-once provider execution.

Keep the original config, goals, checks, optional source tree, installed harness,
and engine bytes unchanged and available at their recorded paths. Changing these
inputs or upgrading the runtime requires a new run. Runs are resumable in their
original environment, not relocatable state bundles. `status` shows the last
saved status; `report` verifies evidence and derives attempt results and
same-case repair/regression transitions.

Commands emit JSON. Exit codes are `0` for an accepted run or status/help, `1`
for a report/run that is not accepted, and `2` for configuration or execution
errors. An error preserves evidence for investigation and possible resume.

## Automatic agent adapters

The built-in Codex adapter launches a fresh `codex exec` session for every build,
repair, or review, with a structured response schema. Set `executable` to an
absolute path if `codex` is not on PATH. Model names are configuration values;
use models your account supports. The harness retains provider output and
requested model/session provenance instead of trusting a self-reported model
field as proof.

To integrate another runtime, configure either role as:

```json
{"type": "command", "command": ["/absolute/my-agent-adapter", "{request}"]}
```

The command receives a request JSON path. Available substitutions are `{request}`,
`{response}`, `{workspace}`, `{bundle}`, and `{node}`. The adapter must implement
a fresh independent session, perform the task, write valid JSON at the request's
`responsePath`, and exit successfully. Build/repair requests include `kind`,
`attempt`, writable `workspace`, fixed `bundle`, `requestHash`, and repair
`feedback` when applicable. Review requests also include `candidate` and visible
`results`. The reviewer must leave the candidate unchanged.

Build or repair response:

```json
{"requestHash": "EXACT_HASH_FROM_REQUEST", "summary": "Implemented and checked the scoped behavior."}
```

Passing review response:

```json
{"requestHash": "EXACT_HASH_FROM_REQUEST", "summary": "Scoped behavior checked.", "verdict": "pass", "findings": []}
```

A failing review uses `"verdict": "fail"` with one or more findings, each having
`goalId`, `entryId`, `requirementQuote`, `expected`, `observed`, and
`scopeJustification`. `requirementQuote` must be an exact nonempty substring of
that acceptance entry. Explain why the behavior falls within scope. Review
summaries and findings are retained with raw process output; an observation
outside the goals is not an actionable failure. Do not fabricate live output by
returning a recorded response.

## Preserved evidence and isolation

Run directories retain frozen input manifests, per-attempt candidate directories
and archives, agent requests/responses, exact process invocations, stdout/stderr,
exit status, visible and held-out results, local signed measurements, and hashes
for completed stages. Failed executions and partial work remain alongside later
retries. Resume and report verify recorded identities before using evidence.
The engine uses local ephemeral signing identities; this is not a production
remote attestation service or an authorization to land work.

This is trusted local execution. Builders are instructed to read only their
bundle and artifact; reviewers receive separate sessions; held-out results are
withheld from their prompts. This does not enforce filesystem read isolation.
Codex sandbox settings constrain writes, while generic command adapters and
probe commands run with the invoking user's permissions. For strict secrecy or
untrusted code, provide an isolated execution environment that exposes only the
intended inputs. Hash checks detect workflow changes; they do not make a hostile
local process safe or guarantee independence from information it can read.

## Persistent reviewer probes and quarantine

Opt into executable reviewer validation with a public-launchable pinned original:

```json
{
  "reviewerProbes": {
    "original": "./original-adapter",
    "timeoutMs": 60000,
    "repetitions": 2,
    "evidenceRetries": 2
  }
}
```

This extends the existing config. `original` is relative to its config file and
must be a materialized directory, with the same public entrypoint as a candidate.
The harness copies and hashes it, checks it remains unchanged, and supplies its
run-local path as `request.reference` only to reviewers. External binaries or
libraries used by an adapter still need their own provenance/environment pins.
Builders' initial requests remain goals-only.

In this mode a reviewer request also supplies a writable `request.probes`
directory and `persistentResults` from already admitted probes. Each finding
retains the existing goal ID, acceptance-entry ID, exact requirement quote,
expected/observed behavior and scope justification, and adds:

```json
{
  "classification": "explicit",
  "probe": "my-behavior.mjs"
}
```

`classification` is `explicit`, `ambiguous`, or `out-of-scope`. `probe` is a
relative `.mjs` filename under `request.probes`, or `null` when there is no
executable proposal. The file must be self-contained; relative helper files are
not copied. It receives a target directory as its first argument:

```sh
node my-behavior.mjs /absolute/target-directory
```

It exercises that target's public interface, writes scratch state outside the
target, and prints exactly one JSON object to stdout:

```json
{"status":"pass","detail":"Observed the required behavior"}
```

Allowed statuses are `pass`, `fail`, and `infrastructure`; diagnostic logs belong
on stderr. A nonzero exit, malformed JSON, or target/probe mutation is an invalid
probe, not a behavioral failure. General-purpose dependencies are allowed, but
probes must not import a target's tests or original implementation as an answer.
Every invocation uses a new copied target and preserves command/process/output
records. The harness executes the **same bytes** at least twice on each original
and candidate. Only stable original-pass/candidate-fail observations attached to
an `explicit` finding are admitted. IDs derive from the goal/entry and executable
hash; previously admitted identical assertions are deduplicated.

Ambiguous/out-of-scope findings are quarantined before execution. Original-failing
or non-reproduced findings are also quarantined; they are not converted into
candidate defects. Missing, invalid, infrastructure, or flaky explicit probes
mark validation incomplete and prevent a clean pass. Quarantined findings and
raw review summaries never enter repair feedback. Reports retain all findings,
classification, observations, and rejection reasons. A `pass` with nonzero
`quarantineCount` is qualified acceptance of the evaluated explicit contract,
not proof that all uncertainty has been resolved.

Admitted probes become immutable regression checks. They run before each later
review and can block acceptance even when that fresh reviewer returns `pass`.
Repairs receive the retained assertion source and current validated failures,
including older probes that regressed. At the end, the final admitted corpus is
replayed across **all** frozen versions for like-for-like repair/regression
metrics. This retrospective replay does not coach earlier versions. Held-out
checks still run only after live repairs terminate and never enter feedback.

New preserved stages are `regressions`, `validation`, and `corpus`, alongside the
existing build/freeze/visible/review/heldout stages. All use the same stage seals,
append-only execution records, interruption handling and resume validation.
Reports expose `rawReviewVerdict`, effective `reviewVerdict`, `acceptedProbes`,
`quarantined`, `validationComplete`, `persistentResults`, the final `corpus`, and
`transitions[].probes`. Probe failures are separate from the original finite
suite scores and signed goal measurements.

The scope classification is a semantic judgment supplied by the reviewer or its
adapter; quoting a goal and passing the reference does not prove a finding is in
scope. An adapter may use a separate scope adjudicator before returning findings.
The harness enforces the recorded classification and executable observations,
not semantic correctness or hostile-code isolation. Probes are trusted local
commands with filesystem/network access under the host execution environment.
Use an isolated runner for adversarial tests.

Configs without `reviewerProbes` retain the original review protocol and behavior.
Existing saved runs must resume with their originally pinned harness runtime;
new runtime code never rewrites their results. Response schemas now bind the exact
request hash to reduce model transcription errors, while validation still checks
it independently.


### Correct reviewer evidence without rebuilding

From 0.3, `reviewerProbes.evidenceRetries` defaults to 2 and controls additional
reviewer correction rounds on the **same frozen candidate**. Set it to 0 to
stop immediately when the initial evidence is incomplete. Missing, malformed,
flaky or infrastructure-blocked explicit probes trigger evidence correction;
they never by themselves spend an artifact repair. A builder repair begins only
after evidence is complete and visible or admitted persistent checks fail.

Correction requests retain `kind: "review"` and add:

- `evidenceRound`: 0 for the initial review, then increasing integers.
- `evidenceFeedback`: the preceding round's blocking findings, error reasons,
  diagnostic details and original probe source text (or null). A correction
  reviewer should repair this evidence or explicitly withdraw/reclassify an
  unsupported claim with reasons, without expanding the review.
- `priorQuarantines`: stable IDs and all recorded quarantine findings from earlier
  attempts and completed rounds of the current attempt.
- `priorAcceptedProbes`: identities and findings for every prior admission.

These histories are reviewer-only. Builder feedback still includes only admitted
findings and retained checks, with a sanitized summary. The runtime does not
interpret semantic equivalence between findings or enforce an adapter's scope
judgments; an adjudicating adapter can use the history to keep those decisions
consistent. Earlier admitted probes remain binding even if a later correction
reviewer returns no findings.

The initial `review` / `validation` stages remain intact. Correction rounds have
`evidence-review-N` / `evidence-validation-N` stages. A sealed `evidence` summary
selects the final review and aggregates all admissions and quarantine records.
Historical `blocksAcceptance` flags describe their original round; the summary's
`complete` field says whether the latest round resolved evidence completion.
Reports add `evidenceRounds`, `evidenceRetries`, and `pendingEvidence`.

When the bounded correction batch is exhausted, `run`/`resume` throw an error
with code `EVIDENCE_INCOMPLETE`; CLI exits 2 and saves status `evidence-incomplete`.
The artifact and builder-repair budget remain unchanged. Explicitly invoking
`resume` authorizes another bounded review-only batch (one resumed correction
plus the configured additional retries), appending new rounds. Completed and
failed prior executions are preserved. No automatic unbounded retries occur.
Protocol-level invalid responses or process errors still interrupt execution;
resume retries the failed stage in a new execution without rebuilding.

A saved 0.2 run must keep its pinned 0.2 runtime. Configurations without reviewer
probes have unchanged behavior, and this release never edits historical results.


### Canonical review citations

From 0.3.1, dispatched review output schemas bind each finding's `goalId`,
`entryId` and full `requirementQuote` together. `findings.items.anyOf` contains one
closed object branch per acceptance entry; guidance goals with no acceptance
entries supply no branch. This prevents schema-constrained providers from mixing
an entry ID with another entry's text or quoting a README sentence instead of
the canonical acceptance string. Classification, executable probe and all other
finding fields remain required as before. The top-level schema stays an object.

The schema helper accepts `responseSchema('review', {goals: specs, ...options})`.
Without `goals`, it retains its generic form. Runtime validation for custom
adapters remains backward-compatible with nonempty exact acceptance substrings;
canonical provider schemas do not retroactively invalidate historical responses.

### Carry scope decisions between runs (opt-in)

Set `"scopeLedger": true` on a new run to record scope history, or import an
export with `"scopeLedger": {"file":"./scope-ledger.json","sha256":"…"}`.
This requires `reviewerProbes`. The complete goal bundle (including README)
must match exactly. The harness snapshots and pins the ledger, supplies history
only to reviewers, and derives exports from sealed validation stages:

```sh
agrestic-harness scope-export RUN_DIRECTORY --output NEW_LEDGER.json
```

Exports must be outside the preserved run and cannot overwrite a file. Use an
export as the next run's input; never edit a run's frozen snapshot. Resume checks
both the snapshot and imported source. Existing no-ledger configurations keep
their behavior.

Every finding in ledger mode includes a `scope` object:

```json
{
  "expectationId": "rpc.batch",
  "expectation": "Accept arrays of valid calls as a batch.",
  "basis": "requirement",
  "newExpectationReason": "Distinct from the single-request operation.",
  "reconsiderationReason": null
}
```

Reuse the ID and expectation text when rewriting a probe for the same behavior.
A new expectation requires a reason distinguishing it from existing ones.
`basis` is `requirement`, `probe-assumption`, or `original-defect`. The latter
two are evaluator observations, not binding exclusions. A probe failing on the
original is separately recorded as `original-failed`; that does not prove an
upstream defect. Exact aliases and relabeled IDs are rejected. Arbitrary
semantic paraphrases cannot be matched mechanically: this mapping is an explicit
reviewer responsibility, not a semantic-deduplication guarantee. Uncertain or
missing mappings do not admit a gate; malformed mappings require evidence
correction.

A conflicting `required`, `ambiguous`, or `excluded` interpretation is quarantined
as `scope-conflict`, with a linked unresolved record. `reconsiderationReason`
proposes a change but cannot authorize it. No conflicting probe becomes repair
feedback. `report.scope` exposes unresolved expectations separately from observed
acceptance: a run may pass its current gates while `scopeResolved` is false.
That is not convergence. A fresh reviewer cannot erase unresolved history by returning no findings,
reaffirming the previous requirement, or adding a probe-assumption/original-failed
observation. Pending conflicts remain latched across the complete decision chain
until an explicit reviewed input revision. Import validation rejects attempts to
reset that latch with an ordinary binding review record.

Reconsideration requires a separately reviewed input revision. Prepare a JSON
file with `expectationId`, `disposition` (`required`, `ambiguous`, or `excluded`),
`rationale`, `reviewer`, `evidence`, and `source`, then run:

```sh
agrestic-harness scope-revise LEDGER.json GOALS_DIRECTORY REVISION.json --output REVISED.json
```

This appends a linked record, preserves every earlier decision and writes a new
file. Import the new file in a **new run**. The CLI records reviewer identity and
evidence; it does not authenticate them or call an adjudicator. Reviewed revisions
are trusted configuration, like goals and check registries. Do not fabricate an
approval or use this command as automatic self-approval by the proposing reviewer.
An accepted revision still requires normal executable validation against both
original and candidate before a new probe can become a gate.

Command adapters must preserve the finding's `scope` object and pass the supplied
ledger/instructions to any separate scope adjudicator. When that adjudicator
changes a finding to a probe-assumption or original-defect observation, it must
update `scope.basis` as well as classification. Generic Codex adapters receive
this contract directly. Instruction-only read isolation remains unchanged.

The cohort `advance.mjs` helper carries history automatically for ledger-enabled
runs, pins its new input, and checks retained gates against that history. A gate
without an explicit mapping, with a non-required effective decision, or with an
unresolved conflict stops preparation. Old no-ledger experiments are not silently
migrated: mapping their retained gates and resolving historical contradictions
requires a reviewed migration before enabling this option. Extra probe admissions
must already have compatible identities in the imported history. The helper does
not automatically merge divergent scope ledgers or discard contradictory gates.

## Reporting supplemental compatibility results

After independent evaluation of a terminal run, attach a target summary to its frozen attempt. Both `status` and `report` then display the final attempt's measured compatibility beside the original gate verdict, and each evaluated attempt carries its own results. Use these commands to read current results after an external evaluation. The on-disk `status.json` is the snapshot from the last harness execution.

```sh
agrestic-harness attach-diagnostics RUN_DIRECTORY browser-checks TARGET_SUMMARY.json
agrestic-harness status RUN_DIRECTORY
```

The target summary contains a numeric `attempt`, the evaluated file manifest in `identity` (relative paths mapped to SHA-256 digests), and a nonempty `rows` array. Each row requires a unique `id`, a `status` of `pass`, `fail` or `infrastructure`, and a string `detail`. The command checks the manifest against the sealed freeze stage and retains the observations and source digest under `supplemental/<attempt>/`. Identical imports are idempotent. Each distinct evaluation uses its own suite name. Missing observations appear as `unmeasured`. A failing case appears under `known-failures` with its ID and detail. Infrastructure outcomes remain visible within each suite. The gate verdict and CLI exit code continue to express the original acceptance decision.
