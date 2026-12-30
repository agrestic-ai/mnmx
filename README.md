# mnmx

Min-maxing your goals. [mnmx.ai](https://mnmx.ai)

mnmx is a goal-driven harness for autonomous project development. Give it an
outcome you want to improve. It investigates the project, chooses useful work,
implements a change, and reviews the result to decide what to do next.

For example, suppose people get stuck after your CLI reports an error. Give
mnmx the goal “people can recover from errors” and it can look for a message
whose advice fails, try the recovery steps, and revise the message. In this
project, a missing config once produced a Node import error. The revised
message tells callers where to run the command and how to select a config.
[See the original and revised messages](docs/testbed/errors-humane.md).

`@mnmx/engine` decides which changes people and agents can land. A change needs
completed prerequisites, and every governing hold must pass on attested evidence.
The engine lands eligible work atomically. It keeps goals, evidence, and history in
Git. Each goal has its own chain of signed records for changes that land,
rejections, claims, and judgments.

A CI job, agent loop, or bot schedules work, runs builds and tests, handles
signing, and manages keys. It calls the engine through `read`,
`check`, and `submit`.

The engine is a headless library with an optional `mnmx` command wrapper. It
requires Node.js 22.18 or later and has no runtime package dependencies. Its
production `GitStore` requires `git`.

## Install the engine and improvement harness together

Open your project folder. If you share tools across npm workspaces, open the workspace root. This command installs both [release packages](https://github.com/agrestic-ai/mnmx/releases/tag/v0.3.1) in the current folder so the harness and CLI use the same engine.

```sh
npm install --prefix . --save-dev --save-exact https://github.com/agrestic-ai/mnmx/releases/download/v0.3.1/mnmx-engine-0.3.1.tgz https://github.com/agrestic-ai/mnmx/releases/download/v0.3.1/mnmx-harness-0.7.1.tgz
```

The `--prefix .` option keeps the install here even if a parent folder has its own `package.json`. npm creates `package.json` if needed. Keep `package.json` and `package-lock.json` in Git and add `node_modules/` to `.gitignore`.

npm may warn about the install script for `@mnmx/engine`. You can skip it because the release is already built.

To build from source instead, run `npm ci`, `npm run build`, `npm pack --ignore-scripts` and `npm pack ./packages/harness --ignore-scripts` in a checkout, then install the two tarballs together.

## Run one improvement turn

The harness uses the Codex CLI unless you choose another agent, so sign in to
Codex. To use Claude Code, first save the
[two example files on the homepage](https://mnmx.ai/#claude-code). Commit your work
and the new files, so that you can tell the turn's edits from your own. Then run
one turn from the application you want to improve. It edits the working tree when
it finds an action.

```sh
npx --no-install mnmx-harness loop --turns 1
```

A turn usually takes 2 to 20 minutes. In a terminal you see each step as it
starts and a short summary at the end.

The harness uses your configured goals and critique questions. In a project
without a configuration or goals file, it starts by looking for a gap between
documented behavior, implementation, and tests. Inspect the diff and the
report under `.mnmx/loops/` to see what it chose, why, and how it checked the
result. [Loop configuration and verification](packages/harness/README.md#critique-and-implement-for-n-turns)

An existing application can also use a supervised loop without initializing a
Git repository. Once you have a supervised profile, rehearse its handoff with
`npx --no-install mnmx loop doctor review.json --smoke`.
[Supervised profile and handoff guide](packages/harness/README.md#supervised-loops)

## Run the pilot locally

Choose a trusted Git project with a committed `npm test` script in its root package. For a project with dependencies, choose a commit that includes an npm lockfile so the starter can run `npm ci`.

Use a separate full clone outside other npm workspaces, and run the commands below from its root. Keep your temporary directory outside npm projects too. npm can pick up tools from a parent folder when it runs the tests, so the check stops if it finds any there.

```sh
npm install --prefix . --no-save --package-lock=false https://github.com/agrestic-ai/mnmx/releases/download/v0.3.1/mnmx-engine-0.3.1.tgz
./node_modules/.bin/mnmx init
./node_modules/.bin/mnmx check demo
```

`check demo` uses just the engine. It tests committed HEAD in a fresh checkout without saving a decision. Look for `"verdict": "pass"`. A `fail` means the test command failed. For `unknown`, check the committed script, lockfile and install output.

To save a local decision, use `submit demo`. It runs the check again. Both `fail` and `unknown` return a rejection. Repeating the same commit and result can return an earlier decision without changing `latest`. The answer then says `"replayed": true`.

```sh
./node_modules/.bin/mnmx submit demo
./node_modules/.bin/mnmx read demo
```

`read demo` shows the latest signed decision from a separate local Git repository. Check the commit in `latest.requestId` against `git rev-parse HEAD`. Submitting leaves your branch in place. The pilot guide walks through a clean-reader replay and observation of an existing GitHub Actions workflow. [Pilot guide](docs/pilot.md)

## Install the engine alone

The packages are not on npm yet. To use the engine without the harness, install it from the public release:

```sh
npm install --prefix . --save-exact https://github.com/agrestic-ai/mnmx/releases/download/v0.3.1/mnmx-engine-0.3.1.tgz
npx --no-install mnmx --help
```

Changes made after the newest release need a build from source. You can install the engine from a Git commit:

```sh
# Replace COMMIT with the full commit SHA you want to install.
npm install --prefix . 'git+https://github.com/agrestic-ai/mnmx.git#COMMIT'
```

Git installation builds JavaScript and declarations through `prepare`; npm must
be allowed to run that build script. The release package is already compiled
and needs no TypeScript build tool. The source repository is
[agrestic-ai/mnmx](https://github.com/agrestic-ai/mnmx).

## Command line

The package's `mnmx` bin loads a project `mnmx.config.mjs` and calls
its engine. After an install in your project, type `npx --no-install mnmx` where
these examples say `mnmx`. It supports `setup`, `init`, `read GOAL`, `check GOAL`, and `submit GOAL`.
Run `mnmx setup [DIRECTORY]` to have Astra inspect a project and create or revise
its `AGENTS.md` for goal-driven development and harness use, preserving existing
project conventions. It requires an authenticated Codex CLI; `--dry-run` previews
the revision, and `--model` overrides the default `gpt-6.3-astra`.
`init` creates a Git-backed local starter. `pilot init`, `pilot record`, `pilot runs` and
`pilot replay` operate the separate CI audit repository. See the [pilot guide](docs/pilot.md)
and [CLI configuration](docs/cli.md).

To dispatch simultaneous workers, install both the engine and harness in your Git project. Run `npx --no-install mnmx init` once and commit the files it names. Then run `npx --no-install mnmx loop --workers 2`, or `npx --no-install mnmx loop` in each terminal. Workers share an item queue and create isolated candidate branches. Inspect their owners and results with `npx --no-install mnmx loop --status`. [Parallel loop workflow](docs/cli.md#initialize-a-project-and-run-parallel-loops) · [Find a saved turn and check your branch](docs/cli.md#find-a-saved-turn-and-check-your-branch)

A Git hook that runs `mnmx loop` needs a guard variable, because the loop's own commits run the hook again:

```sh
[ -n "$MNMX_IN_HOOK" ] && exit 0
MNMX_IN_HOOK=1 npx --no-install mnmx loop
```

Use `post-commit`, because a loop that ends blocked in `pre-commit` refuses the commit. A hook runs at the top of the checkout, so MNMX must be installed there, or the hook must change to the project folder first; linked worktrees share hooks.

Give a department, campaign, or single deliverable its own project with `npx --no-install mnmx project create PATH --outcome ID --statement TEXT`. Run `npx --no-install mnmx project tree` at the company or product level to see the branches. From a child, `npx --no-install mnmx project show` traces the parent goals and criteria that guide its local work. [Walk through an AntFarm trailer project](docs/cli.md#give-a-subproject-its-own-outcome)

Manual and scheduled workers can use `mnmx claim-next GOAL` to acquire the next project queue item before dispatch. A successful submission closes the item using its acquisition token. [Queue configuration](docs/cli.md#claim-the-next-queue-item)

Agents can use `mnmx --json check demo` to receive live JSON Lines progress and the final verdict. Both executables also accept a command as JSON over stdin. [Agent protocol](docs/cli.md#json-mode-for-agents)

[`@mnmx/harness`](packages/harness/README.md) builds artifacts from goals.
By default, Codex uses `gpt-6.3-astra` to plan each build, `gpt-6.1-terra` to
implement it, and a fresh `gpt-6.3-astra` session to review it. You can set
the model for each role. The harness checks each candidate and resumes
interrupted runs. It supports
Codex, Pi, Claude Code, and custom command adapters. See the
[standalone workflow](docs/standalone-harness.md) for using it in another project
and the shipped [goal-replay skill](skills/goal-replay/SKILL.md) for deriving
reconstructable goals from an existing codebase. The harness is separately
packaged; it is not yet claimed to be published to npm.

Give a goal a `critique` question to have the harness investigate the current project and produce a prioritized plan. This checkout includes questions for `errors.humane`, `code.focus`, and `tests.faithful`. From the repository root with the harness installed:

```sh
mnmx-harness critique scripts/critique.config.mjs
mnmx-harness critique scripts/critique.config.mjs --goal errors.humane --budget 1
```

The automatic loop remembers past reviews across runs. [Critique configuration and outputs](packages/harness/README.md#critique-a-project)

To see what a reader takes away from a piece of writing, run
`mnmx reading README.md --intent private-intent.txt`. A fresh reader sees only
the text. Add `--revise` to edit it and screen the result with another reader.
The same command screens images and sampled video. Add `--audio-model NAME`
to give a local audio-capable reviewer the soundtrack. Use `--playback` to collect
a first reading of the original film or recording, including what the viewer heard.
[Blind reading workflow](docs/cli.md#find-out-what-a-reader-takes-away)

## Try it locally

This engine API example shows how a proposed change qualifies to land. Its
attested coverage of 90% clears the 85% minimum while the 95% target leaves
room for improvement.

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

Import the authoring helpers from `@mnmx/engine/stdlib`. Adopt a library
goal with the same owner and review defaults as your other goals.

```ts
import { goal } from "@mnmx/engine";
import { buildTests, buildTypecheck } from "@mnmx/engine/stdlib";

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

Add `owned(maintainProjectGoals())` from `@mnmx/engine/stdlib` to the
project's goals to get suggestions for stale requirements, overlapping goals
and missing outcomes. Run
`mnmx-harness critique critique.config.mjs --goal goals.maintain --budget 1`
to review the goal set. The critiquer returns proposed revisions in
`goalProposals`. Use `mnmx-harness loop --goal goals.maintain --budget 1 --turns 1`
to let the loop accept and verify one revision when the evidence warrants it.
Ordinary implementation turns must preserve the goal definitions. [Configuration example](packages/harness/README.md#maintain-the-projects-goals)

`testsFaithful(judge)` adds a separate review goal with a bundled scoring rubric.
Use `owned(errorsHumane(judge))` to review user-facing errors. The bundled rubric
asks the reviewer to quote each changed message and check that its recovery advice
works for that caller. See [the CLI and HTTP service trial](https://github.com/agrestic-ai/mnmx/blob/main/docs/testbed/errors-humane.md).

Use `owned(crispAnalyticalAmericanEnglish(judge))` to adopt **Crisp Analytical
American English** for public prose. The reviewer compares a passage with its
source, quotes a consequential edit, and checks the facts and qualifications.
See the [blind comparison of the homepage and README](https://github.com/agrestic-ai/mnmx/blob/main/docs/testbed/crisp-analytical-american-english.md).

A visual language has named CSS values and design rules. Adopt the homepage
language directly with `owned(visualLanguageGoal(mnmxVisualLanguage, judge))`,
or derive a house style from it. Each supplied key replaces one inherited value.
A child can itself be a parent.

```ts
import { defineVisualLanguage, mnmxVisualLanguage, visualLanguageGoal } from "@mnmx/engine/stdlib";

const studio = defineVisualLanguage({
  extends: mnmxVisualLanguage,
  id: "design.studio",
  name: "Studio",
  tokens: { accent: "#245746" },
  rules: { layout: "Align the task list and its filters on a shared left edge." },
});
const studioGoal = owned(visualLanguageGoal(studio, judge));
```

Here `judge` is the project's reviewer. The builder and reviewer receive the
resolved tokens and rules as acceptance entries. To start a language from
scratch, omit `extends` and supply its own rules and optional tokens.
[Task app side-by-side trial](docs/testbed/visual-language/README.md)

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

The portable [mnmx skill](skills/mnmx/SKILL.md) guides an agent using
mnmx in a project. It contains instructions, not the package, a runtime,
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
`mnmx-log/`. See [generation history](docs/testbed-history.md) for snapshot
and comparison guidance.

## How it works

- Goals name the desired result, governing holds, evidence, ownership, and next review.
- The improvement harness investigates the project, produces a prioritized plan, and implements the highest-priority action on each turn. The next turn reviews the updated working tree to choose the next improvement.
- The harness collects evidence and calls `read`, `check`, then `submit`. Prerequisites must be explicitly finished and inherited holds must pass on attested evidence about the exact candidate.
- Each land or rejection leaves a signed record. A land moves the workspace head and appends its record in one store transaction.

See [the philosophy](docs/philosophy.md) for the reasoning behind goal loops, recoverability, collaboration, and organizational context.

## Repository layout

| Path | What it contains |
| --- | --- |
| [`src/`](src/) | Engine, optional CLI, store, policy, and records implementation |
| [`goals/`](goals/) | mnmx's own goals and acceptance entries |
| [`testbed/`](testbed/) | Maintained generated projects, goals, validators, and provenance |
| [`skills/`](skills/) | Portable mnmx agent skill and installation guide |
| [`scripts/`](scripts/) | Repository harnesses, checks, and testbed commands |
| [`examples/`](examples/) | Example goal definitions and inherited context |
| [`docs/`](docs/) | Design, harness, release guidance, and research archive |

## Development

Run `npm ci` and `npm run check` from the repository root. `check` runs typechecking, unit and harness tests, a clean build, package inspection, and the default **core** testbed validation. Run `npm run testbed:validate -- service` and `npm run testbed:validate -- browser` with their documented prerequisites for the other profiles. CI runs the core profile by default; service and browser are separate validation profiles. See [Contributing](CONTRIBUTING.md) and [Release preparation](docs/release.md). mnmx is MIT licensed; see [LICENSE](LICENSE).

## Further reading

- [Goal definition field guide](https://mnmx.ai/docs/) and [CLI command reference](https://mnmx.ai/docs/cli.html)
- [Design](docs/design.md), [CLI guide](docs/cli.md), and [harness guide](docs/harness.md)
- [Maintained testbed](testbed/README.md) and [generation history](docs/testbed-history.md)
- [Agent skill](skills/README.md)
- [Documentation index and research archive](docs/README.md)
- [mnmx's own goals](goals/README.md)

For opt-in reviews of what people can perceive or accomplish on the delivered surface, see [outcome review recipes and the consumer project example](docs/outcome-reviews.md).
