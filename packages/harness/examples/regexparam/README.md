# Portable regexparam replay

This example reconstructs a scoped `regexparam` API from a fixed requirements
bundle. It is a small end-to-end harness proof, not full upstream conformance.
The goals retain the historical Agrestic experiment's contracts unchanged.
Eleven visible and eleven held-out cases each cover all eleven acceptance
entries. The held-out cases use different examples and run only after all live
build/review/repair work ends; they never become repair feedback.

With Node.js 22.18+, the harness installed, and an authenticated `codex` executable
on PATH, run from this directory:

```sh
agrestic-harness run agrestic-harness.json --output ./runs/fresh-1
```

That command automatically launches a fresh Terra builder and independent Sol
reviewer, performs at most two repairs, preserves every attempt, and evaluates
held-out checks at the end. Model names are configuration values; your account
must have access to the selected models. Use a new output directory each run.
The Codex adapter invokes the Codex CLI without requiring this chat.

To demonstrate a live repair of the preserved historical failed artifact:

```sh
agrestic-harness run agrestic-harness.repair.json --output ./runs/repair-1
```

This starts with `failed/`, runs independent checks/review, and asks Terra to fix
the observed failure. It does **not** apply the recorded historical patch. The
failure is removal of absent optional/wildcard injection segments: the original
candidate incorrectly leaves a trailing slash. Its two source files are copied
unchanged from the historical iteration-2 reconstruction; `failed/` is not an
upstream original.

After an interruption:

```sh
agrestic-harness resume ./runs/fresh-1
agrestic-harness status ./runs/fresh-1
agrestic-harness report ./runs/fresh-1
```

`original/` is evaluator-only baseline material. Its `index.js` is the unchanged
upstream source from revision `d05da2631beb7c5620774dae207cb09c7cbf24cc`, with a
minimal ESM package adapter and upstream MIT license. Provenance and SHA-256 are
in `original/provenance.json`. Run `node baseline.mjs` to independently check both
splits against that pinned original. Builders receive only the goals; do not
copy `original/` or `checks/` into their workspace.

The local runtime provides instruction-based read isolation, not a malicious
agent sandbox. For stronger secrecy, run a command adapter in an isolated
container that receives only the disclosed bundle and its workspace.
