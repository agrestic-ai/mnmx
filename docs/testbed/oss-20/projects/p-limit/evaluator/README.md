# Frozen baseline and evaluator suite

Builder input is only ../bundle. Evaluator files and archives are withheld from builders. Original source is pinned by original-revision.json; no local modifications. Archived upstream tests/docs were inspected; the upstream npm test command was not executed. Independent probes were executed on Node 26.13.0. No rebuild has been attempted here.

From this evaluator directory, reproduce offline:

```sh
original=$(mktemp -d)
tar -xzf original-snapshot.tar.gz -C "$original"
mkdir -p "$original/node_modules/yocto-queue"
tar -xzf ../../yocto-queue/evaluator/original-snapshot.tar.gz -C "$original/node_modules/yocto-queue"
node probes.mjs "$original"
```

Expected: every case pass. probes.mjs exports run(candidateRoot), importing root index.js and returning case mappings plus status/detail. It also supports the command above. Cases each have a 3 second watchdog. Requirement failures produce result records, not process failure; orchestration must inspect statuses. There is no original adapter because both APIs use the same ESM entry convention. Runtime dependencies exist only in temporary extracts; archived dependency sources remain evaluator-only.
