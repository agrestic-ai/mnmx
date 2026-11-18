# Maintained testbed

See the [experiment results index](../docs/testbed/README.md) for shared-corpus comparisons and independently observed failures.

`registry.json` inventories 28 scoped reconstructions: 20 small libraries, Redis,
ripgrep, Excalidraw, and five deeper applications. Each project lives in
`projects/<id>/`:

- `goals/` is the versioned builder input.
- `generated/` is the version-controlled implementation, including any builder tests.
- `validation/` is the separately authored evaluation suite, fixtures, coverage notes
  and preserved upstream license notices. Builder tests never replace this suite.
- `generation.json`, when present, records subsequent maintenance or promotion.
- `agrestic-log/` keeps compact version-controlled summaries of imports and model
  runs, including unsuccessful work. Import time is distinct from unknown original
  generation time; imported models are explicitly `unknown`.

The initial inventory imports the latest selected historical engine-checked builds;
it is not a claim that all projects were freshly regenerated. Registry provenance
links each original candidate, goal bundle and independent evaluator. Redis uses
iteration 4; ripgrep uses iteration 5 plus the explicit maintenance repair recorded
in its generation manifest. Historical experiments remain under `docs/testbed/`.
The initial validated candidates are retained as local Git tags
`testbed/<project>/import`; each import log links its snapshot.

## Continuous validation

Run from any working directory, using the repository script path:

```sh
node scripts/testbed/registry.mjs list
node scripts/testbed/registry.mjs validate core
node scripts/testbed/registry.mjs validate service
node scripts/testbed/registry.mjs validate browser
node scripts/testbed/registry.mjs validate all --output /tmp/testbed-check-unique
```

Validation defaults to `core`; `all` explicitly includes optional environments.
Core needs Node >=22.18 and Python 3. Service needs loopback sockets, Python 3,
`redis-cli` (or `REDIS_CLI`) and Tcl for Redis's pinned protocol fixtures. Browser
needs Playwright, Chromium and pngjs. Install those development dependencies and
run `npx playwright install chromium`; a preinstalled runtime may instead set
`TESTBED_PLAYWRIGHT_MODULE` to its absolute Playwright entry and
`PLAYWRIGHT_BROWSERS_PATH` to its browsers. Core checks task-app’s controller and static
delivery. The browser profile also runs task-app’s Chromium add, edit, undo and
reload workflow alongside Excalidraw’s browser checks. Task-app summaries report
`controller`, `staticUI` and `browser` results separately. Core reports the browser
as `not-run`, and an unavailable runtime during a browser run reports `infrastructure`.

Validation executes the independent suites against a frozen copy, verifies the
inputs remain unchanged, and attests results through the current Agrestic engine.
A failed case, missing case, execution error or nonpassing engine verdict fails the
command. No expected-failure exemption is used. Results and signed measurement
artifacts go to a new `runs/<timestamp>/` directory (gitignored); pass `--output`
to retain them elsewhere. Existing output directories are never overwritten.
The registered tests are finite compatibility slices, not full upstream conformance.

## Regeneration and promotion

Prepare a JSON file identifying the worker and command:

```json
{
  "command": ["my-builder", "--request", "{request}"],
  "model": "your-provider-model-version",
  "role": "builder",
  "task": "Rebuild mitt from the fixed goal bundle",
  "contributors": [
    {"model": "your-review-model-version", "role": "reviewer", "task": "Review the implementation"}
  ]
}
```

`contributors` is optional. These identities and contributions are caller-reported,
not inferred from command names or independently attested. Legacy argv arrays are
accepted and recorded with model `unknown`. Never put credentials or prompt bodies
in worker metadata. The external builder consumes the JSON
request, reads only its `goals` directory and writes its initially empty `workspace`.
The harness does not prescribe a model provider or install an agent CLI.

```sh
node scripts/testbed/registry.mjs regenerate mitt /tmp/builder-argv.json --output /tmp/mitt-build-unique
node scripts/testbed/registry.mjs promote mitt /tmp/mitt-build-unique/generated --output /tmp/mitt-promotion-unique
```

Regeneration gives the builder only goals and an empty workspace, then runs the
independent suite through Agrestic. It never replaces the tracked candidate.
Promotion reruns validation and replaces `generated/` only after all checks pass,
including Chromium interaction for task-app. Explicit `validate task-app` and
task-app regeneration also run the full suite.
Review and commit that diff alongside its generation manifest. Failed builds and
checks remain available as evidence. Validation suites are authored from external
behavioral evidence and independent review, never synthesized from the goal text
or by the regeneration command. Changing goals does not regenerate their oracle.

Builder separation is instruction-based on the shared filesystem; use a separately
sandboxed command/container for a strict security boundary. Canonical goals, validation inputs and
maintained candidates are hash-pinned across execution, but hashing cannot prevent a
malicious builder from reading other files. A passing registered suite does not
establish builder independence or full semantic equivalence.

To add a project, commit its independently authored suite and provenance, goals,
and initial generated candidate, then register its portable suite commands and
profile. Run the registry tests and its full validation before promotion. Keep
prior experimental artifacts as history rather than editing them in place.

## Comparing future generations

Each started regeneration writes `agrestic-log/<run-id>.json`, including builder
failures and failed validation. It records the model/role/task assertions, start
and finish times, elapsed duration, content hashes for code/goals/validation,
independent case counts and failed IDs, and an archived Git revision when available.
The recorded interval covers the whole coordinated run; contributor metadata does
not establish separate per-worker execution times. Raw prompts, commands and
stdout/stderr stay out of these compact tracked logs. Local diagnostics remain in
the ignored run directory.

Nonempty outputs are automatically archived as tagged Git trees after validation,
including unsuccessful candidates; empty failed builds retain only their log.
Snapshots preserve the exact checked source. Remove dependency/cache trees from
the builder output before it finishes; snapshots reject them instead of silently
archiving a different program. Archive failures remain visible in the run log.
Git shares unchanged blobs across generations instead of duplicating complete
versioned folders. Keep tags when cloning or backing up experiments. After a
successful archive, the ignored working output may be removed: its generated code,
goals, independent suite and run metadata are recoverable from the tag. An integrity
failure is logged without archiving potentially modified evaluator inputs.

Compare models against the same goal and validation hashes before interpreting case
counts. Elapsed wall time includes builder and evaluation work; it is not a token,
cost or model-only latency measure. Product behavior comes from the independent
case results. Code quality still needs separately recorded human or independent
review against a fixed rubric; a passing suite alone is not a quality score.

Compare two saved runs (replace RUN_ID with a recorded run ID):

```sh
npm run testbed:compare -- testbed/mitt/import testbed/mitt/RUN_ID
```

The JSON report includes both logs, code change counts, source sizes, and whether
actual goal and validation trees match. To snapshot an existing candidate manually:

```sh
npm run testbed:snapshot -- mitt --run manual-baseline --model unknown
```

That command prints the tag and commit, rejects an existing tag, and leaves the
index and current branch untouched. Use `--metadata path/to/generation.json` to
attach an existing work log; do not invent a model identity for historical code.
See [generation history](../docs/testbed-history.md) for explicit tag backup,
publishing, and retrieval commands.

To assess archived code against today's maintained goals and independent tests,
extract the tagged tree into a temporary directory and validate its `generated/`
subdirectory without promoting it:

```sh
mkdir /tmp/mitt-comparison
# Replace TAG with the archiveTag recorded in agrestic-log/<run-id>.json.
git archive TAG | tar -x -C /tmp/mitt-comparison
node scripts/testbed/registry.mjs validate mitt --source /tmp/mitt-comparison/generated
```

`--source` requires exactly one explicit project ID. This comparison deliberately
uses current canonical goals and validation, not the historical versions preserved
in the snapshot; compare their hashes to distinguish model changes from changed
requirements or tests.
