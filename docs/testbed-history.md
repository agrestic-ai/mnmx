# Comparing generations over time

Keep **one current source tree per project**, plus **Git snapshots of generations**
and **small work logs**. Avoid copying every entire checkout into a dated directory.

## What is retained

Each `testbed/projects/<project>/` has:

- `generated/`: the current reviewed implementation, committed with the repository.
- `goals/` and `validation/`: separate maintained requirements and independent tests.
- `agrestic-log/`: compact JSON summaries identifying the run, model, role, task,
  start/end times, validation outcome, content hashes, and archived Git revision.

Generation snapshots are Git commits referenced by immutable
`testbed/<project>/<run-id>` tags. A snapshot includes the generated source,
requirements, independent validation material, and its run metadata. It does not
copy the whole Agrestic repository into each experiment. Git shares identical
file contents across trees and can delta-compress related revisions when packed.
Unchanged validators and fixtures therefore do not require a fresh full copy in
each archived run. Snapshots preserve source files exactly, including build output used by a project.
Dependency and cache directories such as `node_modules` are rejected instead of
being silently omitted; keep them outside the final source workspace.
New or heavily changed source still takes space; Git is not a
quota or unlimited artifact store.

Temporary `testbed/runs/` directories hold working copies and verbose execution
artifacts and are ignored. Once a snapshot and its compact log are verified and
backed up, those temporary directories can be removed. Keep large videos,
screenshots, dependency caches and raw agent transcripts outside source history;
when such evidence is needed, retain it in artifact storage and record its URI
and checksum in the experiment's review notes. No cleanup deletes files
automatically.

## Model attribution

Use an explicit model identifier when starting a generation; ideally the exact
provider model version, rather than an alias that may later point elsewhere.
The builder configuration records the model, role and task. Model names are
caller-reported provenance, not engine-verified proof of which model ran.
Unknown historical identities remain unknown. Failed attempts are logged too,
so comparisons do not silently select only successful runs.

The run log records work timing and results without embedding prompts, private
credentials or raw model output. If multiple workers participate, identify their
roles and work in the supplied worker metadata. Preserve a later repair as its
own attributed work instead of relabeling the initial generation as successful.

## Fair comparisons

For a model comparison, hold goals, independent validation, builder tooling,
execution environment and budget constant where possible. Snapshot both runs.
Use the history comparison command to inspect model metadata, source size and
code changes. A code-size reduction is a measurement, not proof of better code.

Assess the final product using independent behavior tests, and review code quality
against an explicit rubric with separately attributed reviewers. Record failures,
manual coaching, repair attempts, dependency changes and resource use. When goals
or validators change, report that change alongside results; old and new pass
counts alone are not comparable. The snapshot preserves the old oracle, while a
separate recheck against today's suite measures current compatibility.

See the [testbed guide](../testbed/README.md) for generation and history commands.

## Publish and retrieve snapshots

Tags live in the repository's Git object database. They do not move the checkout
or stage unrelated work. A source-only ZIP or a normal branch push is insufficient
to back them up. After reviewing a release, a maintainer can explicitly publish
just the testbed snapshot namespace:

```sh
git push origin 'refs/tags/testbed/*:refs/tags/testbed/*'
```

Fetch that namespace explicitly when obtaining history in another checkout:

```sh
git fetch origin 'refs/tags/testbed/*:refs/tags/testbed/*'
```

These commands require a configured remote. The testbed never pushes or publishes
a snapshot automatically. Keep run logs in normal repository commits as the
searchable catalog, and keep their referenced tags when pruning local history.
