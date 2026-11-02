# Goal replay: iterations 4–6

Three sequential goals-only rebuild/evaluate/refine cycles requested by the user.
Each builder and evaluator has a fresh context. Builders receive only frozen
`goals/` files plus generic operational/tooling instructions. Isolation is an
instruction boundary on a shared filesystem, not an OS access-control guarantee.
No reconstruction replaces the original implementation.

`acceptance-cases.md` is evaluator-only: stable semantic cases C01–C20 used across
these cycles. Goal refinements and source snapshots live in the sibling
`iteration-4`, `iteration-5`, and `iteration-6` directories. Quality scores are
independent rubric readings, not runs of the goals' pinned judge model. Cases
marked untested or inspection-only do not count as independently demonstrated.

The user selected this expiry contract before iteration 4: authorize while the
transaction holds relevant ref locks, then allow completion to cross expiry.
Expiry before locked authorization must reject; claim replacement must stay
excluded until commit. This supersedes iteration 3's stricter visibility deadline.

## Preserved baseline

`baseline.tar.gz` contains the original source, revised iteration-4 goals,
documentation and measurement runner. It includes pre-existing local changes and
is not necessarily a committed revision. `baseline-measurement.json` records five
passing mechanical holds and 42 original tests. Passing those checks does not
establish that the original satisfies all revised behavioral requirements.

## Reproduction

Use Node 26 and Git with merge-tree and update-ref transaction support. For the
chosen iteration, extract its `reconstruction.tar.gz` into a fresh directory,
install generic dev dependencies with `npm ci`, then run `npm run typecheck`,
`npm test`, and `npm run build`. Copy its independent probe script into a separate
temporary evaluation directory and invoke it with the candidate path as its
argument; read its case-result JSON as well as command output. Each report records
its precise commands and any additional evaluator files.

To repeat the trusted measurement, extract this baseline, run `npm ci` and
`npm run build` there, then run:

```sh
node scripts/reconstruction/measure.ts /absolute/path/to/candidate --out /absolute/path/to/measurement.json
```

The baseline runner's mechanical holds are unchanged across these cycles. Inspect
each iteration's own goals for the behavioral specification it was built from.
Archives omit dependencies, build output and caches. Input manifests preserve the
exact supplied goal files; goal deltas and refinement notes record changes between
runs. Completion of three cycles is a budget boundary, not evidence of convergence.
