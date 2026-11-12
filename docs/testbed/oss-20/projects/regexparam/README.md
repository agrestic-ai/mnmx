# regexparam goal replay testbed

Status: bootstrap complete; no reconstruction or evaluation has run yet.

Builder input: bundle/README.md and bundle/goals.json. Project-level input-manifest.json hashes exactly those requirement files; the manifest is outside builder input. Evaluator-only evidence is under evaluator/; do not give it to the builder.

Baseline: 11/11 independent cases pass on pinned original source, Node v26.13.0. Upstream tests were inspected, not executed. Scope and exclusions are in bundle/README.md.

## Reproduce original baseline

From this project directory, run:

```sh
original=$(mktemp -d)
tar -xzf evaluator/original-snapshot.tar.gz -C "$original"
node evaluator/original-adapter.mjs "$original"
```

The baseline adapter loads archived original ESM source directly, avoiding historical build-tool dependencies. Its runtime dependency linkage, if present, uses evaluator-only pinned source copies. No npm install or node_modules is needed. Each result includes id, goalId, entryId, status and detail. Requirement failures are JSON results; process errors indicate harness failures. Expected result: all 11 cases pass. Temporary paths in baseline-command.log describe the initial run; the archive command above is the durable reproduction.

## Run a reconstruction

```sh
node evaluator/probes.mjs /absolute/path/to/candidate
```

Candidates expose Node ESM root index.js as specified by the bundle. The probes export async run(candidateRoot) and load no candidate tests or fixtures. No tests of implementation structure, byte size or benchmark performance apply.
