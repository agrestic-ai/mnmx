# Standalone harness proof

Executed November 14, 2026. Two independent Git repositories installed local npm
tarballs of `@agrestic/engine` and `@agrestic/harness`. The installed harness
launched every Terra and Sol session through `codex exec`; the chat coordinator
did not dispatch the experiment agents or supply their responses or patches.

The harness works independently, including automatic repair and honest terminal
rejection. These runs did **not** establish full satisfaction of the goals:
both reached the two-repair cap with a remaining Sol finding.

| Run | Preserved attempts | Live agent sessions | Visible passes | Held-out passes | Regressions | Final status |
| --- | --- | --- | --- | --- | --- | --- |
| Fresh goals-only reconstruction | 3 | 6 | 10 → 11 → 11 / 11 | 10 → 11 → 11 / 11 | 0 | exhausted |
| Preserved historical failure, final package | 3 | 5 | 10 → 11 → 11 / 11 | 10 → 11 → 11 / 11 | 0 | exhausted |

Every failed build remains available. In both runs the first repair fixed the
missing optional/wildcard injection segment that incorrectly left a trailing
slash. Sol subsequently found additional edge cases; their feedback drove the
second repair. Both final reviewers rejected supplementary-plane Unicode case
folding: a static `/𐐀` route did not match `/𐐨`.

The additional review edge cases also fail against the pinned upstream original.
They reveal gaps between the broad written goals and the tested original, rather
than additional upstream compatibility regressions. The original passes the
registered 11 visible and 11 held-out cases. No goals, registered cases, findings,
or terminal verdicts were changed to make the runs pass. See the independent
[audit](final-audit.md) for supplemental observations and exact identities.

## Reproduce from another repository

Once the local tarballs have been installed and the packaged regexparam example
copied into a separate project, this command performs the entire live run:

```sh
npx --no-install agrestic-harness run agrestic-harness.json --output runs/fresh-new
```

The repository also provides a single setup-and-run command, including packing,
offline local installation, a new external Git repository, original baseline
validation, and automatic live dispatch:

```sh
npm run harness:proof -- /tmp/my-new-regexparam-project
# Or start from the preserved failed artifact:
npm run harness:proof -- /tmp/my-new-regexparam-repair --repair
```

Both paths must be new. Node.js 22.18+, npm, Git, tar, an authenticated Codex CLI,
and access to the configured models are required. Model IDs and executable are
configurable. Exit 1 means the completed artifact was not accepted; exit 2 means
an execution/configuration error. The packages have not been published to npm.

## Resume and validation

`agrestic-harness resume RUN_DIRECTORY` continues the last incomplete stage with
a fresh agent session and keeps interrupted executions. It does not resume the
model's conversation. Completed stages are reused after integrity checks.

The completed final-package live run was resumed without any new agent calls;
all 184 files under its attempts remained byte-identical. Its rejected terminal
verdict correctly remained `exhausted` with exit 1. See
[completed-resume.json](completed-resume.json).

Nine tests against the packed package installed outside the source repository
pass, including actual CLI SIGTERM interruption, SIGKILL with a surviving nested
check process, concurrent-resume refusal, recovery between sealing and checkpoint
publication, immutable failed dispatches, tamper rejection, and held-out regression
failure despite passing visible checks and review. These interruption tests use
deterministic command adapters, not model calls. The full `npm run check` also
passes: 264 repository tests, typechecking, build, package boundary/smoke tests,
core testbed validation, and the nine installed-harness tests.

## Preserved evidence

- [Summary and provider session IDs](summary.json).
- [Fresh report](fresh-report.json), [manifest](fresh-manifest.json), and
  [complete evidence archive](fresh-evidence.tar.gz).
- [Final-package repair report](repair-report.json), [manifest](repair-manifest.json),
  and [complete evidence archive](repair-evidence.tar.gz).
- [Full validation log](full-check.log).

Archives retain each candidate, archive, stage, request, response, raw process
log, scoped review, signed engine measurement, fixed inputs, original baseline,
installed harness source, and both package tarballs. Original external working
repositories remain at `/tmp/agrestic-regexparam-standalone-fresh-20261114` and
`/tmp/agrestic-regexparam-standalone-repair-20261114`.

The fresh proof used an earlier package snapshot while checkpoint hardening and
report-field distinctions were finalized. Its exact code is preserved. The repair
proof's installed harness source matches the final shipped source byte-for-byte.
Old runs must use their pinned installation and original input paths; evidence
archives are portable for inspection, but active resume is not relocatable.

Local filesystem read separation remains instruction-based. Codex's sandbox
restricts writes; it does not make held-out inputs unreadable. Use an isolated
command adapter and check environment when stronger boundaries are required.
