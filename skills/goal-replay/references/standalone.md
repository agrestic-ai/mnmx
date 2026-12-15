# Portable reconstruction with the standalone harness

Use this workflow when an existing project should supply goals from which a
fresh agent can build a functionally equivalent implementation. It uses the
separately installed `@mnmx/harness`; do not assume the `mnmx` engine CLI
or an installed skill includes that runtime. Inspect the installed harness's
README and `mnmx-harness --help` before generating a config if versions
have changed. Do not claim an npm release exists without checking.

## Prepare the project

Read bootstrap.md first. Reconcile with existing project files instead of
creating a competing set of goals. A useful default layout is:

```
reconstruction/
  goals/                 disclosed builder bundle: goals.json, README.md
  checks/                evaluator-only probes and case registries
  baseline/              original revision, evidence map, original results
  harness.json           portable paths and adapter configuration
  runs/                  new output directory for every fixed-input run
```

Keep the original source outside `goals/`. The bundle must stand on its own:
name the public entrypoint, commands or API signatures, input/output formats,
runtime constraints, installation/build contract, important failure semantics,
and intentional exclusions. Specify artifact entrypoints required by probes;
do not encode internal module layout as a requirement. Public synthetic examples
can clarify a contract. Do not copy implementation or evaluator answers.

For each acceptance entry, write independent visible and held-out scenarios.
Both splits need useful coverage, and their case IDs must be disjoint. Hold out
scenarios, not undisclosed product requirements. Add boundaries, negative cases,
and state after failure. Scope a manageable compatibility slice honestly when
full reconstruction would exceed the user's budget.

Use the existing mnmx JSON format when the project has one. A simple
acceptance goal looks like:

```json
{
  "id": "route.parse",
  "statement": "Compile the documented route grammar into matching behavior.",
  "owner": "op:maintainer",
  "nextReview": {"on": "replay-evaluated"},
  "hold": {"max": 0},
  "measure": {"demonstrated": true},
  "acceptance": {
    "optional": "An optional final parameter accepts both an absent value and a trailing slash."
  }
}
```

The owner identifies the project's accountable person; do not invent authority
or reuse the example identifier as a claim about a real user. `goals.json` is an
array. Preserve existing context/submission configuration when present instead
of requiring organizational context for simple projects.

Each registered case has `id`, `goalId`, `entryId`, `scenario`, and `expected`.
A probe accepts the candidate directory and writes a JSON array of results to
stdout, with `id`, `goalId`, `entryId`, `status`, and `detail`. Use stderr for
logs. A behavioral mismatch is a `fail` result; a broken runner exits nonzero.
The probe must execute the candidate's public surface, not its self-authored
tests. Run both splits against the pinned original and retain raw evidence.
Classify baseline failures before claiming the suite represents intended scope.

## Configure automatic agents

A config uses paths relative to the config file:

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
    "orchestrator": {"type": "codex", "model": "gpt-6.3-astra"},
    "builder": {"type": "codex", "model": "gpt-6.1-terra"},
    "reviewer": {"type": "codex", "model": "gpt-6.3-astra"}
  },
  "maxRepairs": 2,
  "agentTimeoutMs": 1200000,
  "checkTimeoutMs": 30000
}
```

Each role accepts `codex`, `pi`, or `claude` and needs its CLI installed,
authenticated, and able to access the configured model. Use model names available to the target user; do not
assume these experiment settings are universal. A command adapter can integrate
another provider: `{ "type": "command", "command": ["/path/to/adapter", "{request}"] }`.
It must follow the installed package's request/response contract and launch a
fresh session for each task. Never label a prerecorded response as a live call.

With the package installed in the target repository, launch from that repository:

```sh
npx --no-install mnmx-harness run reconstruction/harness.json --output reconstruction/runs/first
npx --no-install mnmx-harness status reconstruction/runs/first
npx --no-install mnmx-harness resume reconstruction/runs/first
npx --no-install mnmx-harness report reconstruction/runs/first
```

`run` dispatches the configured orchestrator, builder, and reviewer. The first
plan derives from the goals bundle. Repairs use visible failures and scoped
review findings. Each session produces its own response.
Held-out evaluation is deferred until the live repair sequence is finished.
A fixed-input run never changes goals or cases to obtain a passing verdict.

## Resume and report

Use `resume` for an interrupted harness run; never delete a lock or rewrite
state to force progress. Let the runtime validate persisted evidence and handle
incomplete phases. Changed goals, probes, or contracts belong in a new output
directory. Retain failed and interrupted attempts, process logs, agent responses,
and same-case comparisons. Distinguish repaired cases, regressions, reviewer
findings, and infrastructure or provider errors.

The local harness uses instruction-based separation of builder/reviewer and
held-out inputs. It is not an OS sandbox: a process with filesystem access may
read beyond its assigned inputs. For adversarial or stricter evaluations, supply
an isolated command adapter and execution environment; do not report enforced
secrecy merely because paths were omitted from prompts.

Report the exact command, harness version, original pin, input identities,
models and actual dispatch evidence, attempt count, visible and held-out results,
and unresolved failures. One passing run proves those checks on that artifact;
claim convergence only under the skill's fresh-replay criterion.
