# Evaluator materials

The builder receives only ../bundle. Original source and this directory are evaluator-only.

Reproduce from this directory (Node 26 used for baseline):

```sh
original=$(mktemp -d)
tar -xzf original-snapshot.tar.gz -C "$original"
node probes.mjs "$original" --original
```

For a reconstruction implementing the bundle entry: `node probes.mjs /absolute/candidate/root`. The runner exports async run(candidateRoot) and returns statuses per case; requirement failures do not crash the harness. Baseline paths in baseline.json are temporary retrieval locations; the archive is the durable reproduction source. No reconstruction was performed at bootstrap.
