# Agrestic

`@agrestic/engine` is a goal and compliance engine for work done by people and
agents together. It keeps goals, evidence and history in git, and decides what
may land: a change needs finished prerequisites and every governing hold
to pass on attested evidence, and every land, rejection, claim and judgment is a signed
record on the goal's own chain. It is headless. A harness, whether a CI job, an
agent loop or a bot, owns attention and execution and makes three calls:
`read`, `check` and `submit`.

Agrestic is a library with an optional `agrestic` command wrapper. It is not
an autonomous agent. A harness owns scheduling, building, testing, signing and
key management. The engine checks goals and evidence, then records the
decision and lands eligible work atomically. It requires Node.js 22.18 or
later, has no runtime package dependencies, and requires `git` for its
production `GitStore`.

## Install

After publication to npm:

```sh
npm install @agrestic/engine
npx @agrestic/engine --help
```

Once these changes are pushed, you can also install from a pinned Git commit:

```sh
# Replace COMMIT with the full commit SHA you want to install.
npm install 'git+https://github.com/agrestic-ai/agrestic.git#COMMIT'
```

Git installation builds JavaScript and declarations through `prepare`; npm must
be allowed to run that build script. Registry installations use the compiled
package and need no TypeScript build tool. The source repository is [agrestic-ai/agrestic](https://github.com/agrestic-ai/agrestic).
GitHub hosting does not publish the package to npm.

## Command line

The package's `agrestic` bin loads a project `agrestic.config.mjs` and calls
its engine. It supports `setup`, `init`, `read GOAL`, `check GOAL`, and `submit GOAL`.
Run `agrestic setup [DIRECTORY]` to have Sol inspect a project and create or revise
its `AGENTS.md` for goal-driven development and harness use, preserving existing
project conventions. It requires an authenticated Codex CLI; `--dry-run` previews
the revision, and `--model` overrides the default `gpt-6.1-sol`.
`init` creates a non-overwriting, ephemeral demo config; its `demo` goal
holds on an actual `npm test` result when a package file is present. The
demo's memory store and keys are recreated on each invocation. A production
config must supply durable storage, trusted identities, and candidate-bound
evidence. Run `node dist/cli.js --help` after building this checkout. Once
the package is published, `npx @agrestic/engine init` will scaffold the demo
in a new directory. See [CLI usage and configuration](docs/cli.md).

For automatic goals-to-artifacts reconstruction, the separate
[`@agrestic/harness`](packages/harness/README.md) launches fresh builders and
reviewers, checks each candidate, preserves attempts, and resumes interrupted
runs. It supports Codex CLI and command adapters. See the
[standalone workflow](docs/standalone-harness.md) for using it in another project
and the shipped [goal-replay skill](skills/goal-replay/SKILL.md) for deriving
reconstructable goals from an existing codebase. The harness is separately
packaged; it is not yet claimed to be published to npm.

## Try it locally

From this checkout, run `npm ci` and `npm run build`, then save this as
`quickstart.mjs` in the repository root and run `node quickstart.mjs`:

```js
import { Engine, MemoryStore, KeyRing, ed25519Signer, goal, attest } from "./dist/index.js";

const identities = ["engine:local", "op:ana", "runner:ci"].map((id) => ed25519Signer(id));
const [engineKey, ana, runner] = identities;
const trust = new KeyRing();
for (const identity of identities) trust.add(identity.signer.id, identity.publicKey);

const coverage = goal({
  id: "coverage",
  statement: "Changed code is covered by tests.",
  owner: "op:ana",
  hold: { min: 85 },
  target: 95,
  measure: { from: "artifact:coverage.changed", version: 1, unit: "%", value: ({ percent }) => percent },
  nextReview: { on: "next change" },
});
const checkout = goal({
  id: "checkout",
  statement: "The checkout service ships.",
  owner: "op:ana",
  workspace: "main",
  governedBy: ["coverage"],
  nextReview: { on: "next change" },
});
const store = new MemoryStore();
const base = store.seed("main", { "app.txt": "v1" });
const change = { files: { "app.txt": "v2" } };
const candidate = await store.candidate("main", await store.head("main"), base, change);
const inputs = [attest(runner.signer, {
  name: "artifact:coverage.changed", subject: candidate, content: { percent: 90 },
})];
const engine = new Engine({ goals: [coverage, checkout], store, signer: engineKey.signer, trust });
const request = { requestId: "example-1", goal: "checkout", base, change,
  actor: ana.signer, why: "ship v2", inputs };
console.log((await engine.check(request)).verdict); // pass
console.log((await engine.submit(request)).kind);   // land
```

This uses an in-memory store and temporary keys to show the API. A durable
integration keeps the trusted public keys and stable signer private keys,
evaluates the exact candidate state, and uses a bare or server-side git
repository for `GitStore`. See [the harness guide](docs/harness.md) for claims,
attestation, rejection, concurrency, and policy reloads. Do not put private
keys in source control.

## Goal standard library

Import the authoring helpers from `@agrestic/engine/stdlib`. Adopt a library
goal with the same owner and review defaults as your other goals.

```ts
import { goal } from "@agrestic/engine";
import { buildTests, buildTypecheck } from "@agrestic/engine/stdlib";

const owned = goal.with({ owner: "team:checkout", nextReview: { on: "change" } });
export default [
  owned(buildTypecheck()),
  owned(buildTests()),
  owned({ id: "checkout", statement: "Checkout ships.", governedBy: ["build.typecheck", "build.tests"] }),
];
```

The strict typecheck reads `{ errors }` from `artifact:typecheck`. The suite reads
`{ ok, failed }` from `artifact:tests`. Use `buildTests({ validateTags: true })`
when the runner also reports a `mistagged` array of unknown acceptance references.
`testsFaithful(judge)` adds a separate review goal with a bundled scoring rubric.

Use `owned(demonstratedGoal({ id, acceptance }))` to require passing evidence
for each named entry under the project's owner and review defaults. A single
entry supplies its own statement. Supply a summary statement for multiple
entries. A bare `goal(...)` requires the declaration to supply its own owner.

`acceptanceWithExamples` adds observable examples to an entry. The entry keeps
its evidence ID. For instance, this lookup contract spells out when an empty
path takes precedence over a fallback.

```ts
acceptanceWithExamples("An empty path returns the original root.", [
  { scenario: 'dlv(undefined, [], "fallback")', result: "returns undefined" },
])
```

`compatibilitySlice` expands a project's scope, focus and requirements into
ordinary goal specs and a submission manifest. A `behaviors` map gives each
entry its own goal, as in [p-map](testbed/projects/p-map/goals.ts). Use an
ordered `goals` array to keep an existing goal ID and group related acceptance
entries, as in [regexparam](testbed/projects/regexparam/goals.ts). An explicit
statement can also summarize a single detailed entry, as in
[p-timeout](testbed/projects/p-timeout/goals.ts).

`compatibilityReadme(bundle, markdown)` adds the slice's guidance and protected
obligations to a project contract. The [obj-str declaration](testbed/projects/obj-str/goals.ts)
uses the JavaScript variant so one focus statement drives both the goal graph
and the builder README. [Durable Queue](testbed/projects/durable-queue/goals.ts)
uses its existing README directly as the standalone goal's statement.
Run `npm run testbed:expand -- PROJECT` to refresh a declaration's checked-in
builder inputs.

## Agent skills

The portable [Agrestic skill](skills/agrestic/SKILL.md) guides an agent using
Agrestic in a project. It contains instructions, not the package, a runtime,
or signing credentials. [Install and packaging instructions](skills/README.md)
cover ChatGPT/Codex and Claude Code.

## Test bed

Start with the [experiment results index](docs/testbed/README.md) for measured repair progress, paired comparisons and compatibility failures on accepted runs.

The canonical [test bed registry](testbed/registry.json) tracks 28 preserved
project candidates with goals, generated source, and independent validation.
These are historical builds, not claims of fresh regeneration. Run
`npm run testbed:list` to inspect projects and
`npm run testbed:validate -- all` to recheck them. Validation
writes a new result under ignored `testbed/runs/` and does not alter a
candidate. `npm run testbed:regenerate -- PROJECT BUILDER_ARGV_JSON_FILE`
makes a fresh goals-only attempt; `npm run testbed:promote -- PROJECT SOURCE_DIRECTORY` replaces a canonical candidate after independent
validation. Read [test bed instructions](testbed/README.md) before those
commands. Nonempty generation attempts are automatically archived as compact Git tags,
with per-run model, work, and timing summaries under each project’s
`agrestic-log/`. See [generation history](docs/testbed-history.md) for snapshot
and comparison guidance.

## How it works

- Goals name the desired result, governing holds, evidence, ownership, and next review.
- Prerequisites must be explicitly finished; inherited holds must pass on attested evidence about the exact candidate.
- Each land or rejection leaves a signed record. A land moves the workspace head and appends its record in one store transaction.
- The harness decides when to work, collects evidence, and calls `read`, `check`, then `submit`.

See [the philosophy](docs/philosophy.md) for the reasoning behind goal loops, recoverability, collaboration, and organizational context.

## Repository layout

| Path | What it contains |
| --- | --- |
| [`src/`](src/) | Engine, optional CLI, store, policy, and records implementation |
| [`goals/`](goals/) | Agrestic's own goals and acceptance entries |
| [`testbed/`](testbed/) | Maintained generated projects, goals, validators, and provenance |
| [`skills/`](skills/) | Portable Agrestic agent skill and installation guide |
| [`scripts/`](scripts/) | Repository harnesses, checks, and testbed commands |
| [`examples/`](examples/) | Example goal definitions and inherited context |
| [`docs/`](docs/) | Design, harness, release guidance, and research archive |

## Development

Run `npm ci` and `npm run check` from the repository root. `check` runs typechecking, unit and harness tests, a clean build, package inspection, and the default **core** testbed validation. Run `npm run testbed:validate -- service` and `npm run testbed:validate -- browser` with their documented prerequisites for the other profiles. CI runs the core profile by default; service and browser are separate validation profiles. See [Contributing](CONTRIBUTING.md) and [Release preparation](docs/release.md). Agrestic is MIT licensed; see [LICENSE](LICENSE).

## Further reading

- [Design](docs/design.md), [CLI guide](docs/cli.md), and [harness guide](docs/harness.md)
- [Maintained testbed](testbed/README.md) and [generation history](docs/testbed-history.md)
- [Agent skill](skills/README.md)
- [Documentation index and research archive](docs/README.md)
- [Agrestic's own goals](goals/README.md)
