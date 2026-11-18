# Agrestic command line

The optional `agrestic` executable calls an engine supplied by your project.
It does not choose work, run an agent, host a service, or turn the library into
a scheduler. The executable ships in `@agrestic/engine` and needs Node.js
22.18 or later. The library API remains available without invoking the CLI.

## Commands

```text
agrestic --help
agrestic --version
agrestic setup [DIRECTORY] [--dry-run] [--model MODEL] [--codex PATH]
agrestic init [--config PATH]
agrestic read GOAL [--config PATH]
agrestic check GOAL [--config PATH]
agrestic submit GOAL [--config PATH]
```

## Set up goal-driven work

Run `agrestic setup` in a project, or `agrestic setup /path/to/project`, to create
or revise its `AGENTS.md`. Setup calls an authenticated local Codex CLI with
`gpt-6.1-sol` by default. Sol inspects the project's existing guidance, goals,
checks and harness configuration in a read-only sandbox and returns a complete
document. Its instructions preserve project conventions, establish acceptance
criteria before implementation, and guide independent verification and harness
run/resume/report usage. Missing harness pieces are described as next steps.

The command writes the returned document after validating the response and
checking that the original instructions have not changed during the agent call.
An existing lowercase `agents.md` is updated in place; multiple casing variants
or a symlink are refused. Identical returned content leaves the file untouched.
Review the resulting diff as you would any agent-authored guidance.

`--dry-run` returns the proposed `content` in JSON without writing it (it still
calls the model). `--model MODEL` selects another model and `--codex PATH`
selects the executable. Normal output includes `path`, `status`
(`created`, `updated`, or `unchanged`), `model`, and `summary`. Setup requires an
existing target directory, may make a billable model call, and times out after
ten minutes. Agent failure or invalid output leaves the original file intact.
It does not install dependencies, create goals or harness configuration, run a
build, or load `agrestic.config.mjs`. `--config` applies to engine commands only.

See the [standalone harness guide](standalone-harness.md) for installation and
configuration. This is separate from the ephemeral `init` demo below.

## Engine commands

`--config` may appear before or after the command. Its default is
`./agrestic.config.mjs`, resolved from the current working directory. `init`
creates that file, or the path you provide, and refuses to overwrite an
existing file. It writes an **ephemeral demonstration**, not a production
harness: each invocation makes a new `MemoryStore` and new keys. It defines
the `demo` goal with a test-success hold. `read demo` shows the goal without
running tests. `check demo` and `submit demo` call `npm test` in the config
file's directory when it has a `package.json`; the demo runner signs the
observed exit status. Without `package.json`, evidence is absent and the
check is `unknown`. A failing test cannot produce passing evidence. A demo
submission's records and workspace state disappear when that process exits.

Run the built checkout directly with `node dist/cli.js --help`, or use its
installed `agrestic` bin. **Once the package is published to npm**, a new
directory can run `npx @agrestic/engine init` without first installing it
locally. The generated config receives the Agrestic API from the CLI, so
that demo also needs no local package import. The package is not claimed to
be published yet.

## Project configuration

The config is trusted executable JavaScript. Its default export is an adapter
object or an async factory receiving the complete Agrestic API. The generated
`agrestic.config.mjs` is a runnable example of the factory form. The returned
adapter has `engine` and, for writes, an async `submission(goalId)` function
that prepares an engine request for that exact goal. In production, this
function should prepare the candidate, run independent checks on that state,
and return the base, change, actor, reason, and candidate-bound attestations.
The `engine` must implement `read`, `check`, and `submit`.
`submission(goalId)` is needed for `check` and
`submit`, and its returned request must target that goal exactly. A `read`
does not call `submission`. The CLI writes results as JSON to stdout. A
passing check or landed submission exits 0; a failed or unknown check, or
rejected submission, exits 1; usage, config, or execution errors exit 2.

For a durable integration, use a bare or server-side git repository with
`GitStore`, retained signer keys, trusted runner and operator public keys, and
evidence bound to the exact candidate hash. `check` previews; only an explicit
`submit` can attempt to land. The engine may record a rejection. See the
[harness guide](harness.md) for claims, attestation, and policy reloads.

Because the config is code, run only one you trust. The CLI does not supply
credentials, trusted people, a runner, or an automatic approval path.
