# jq pinned-original evidence

jq 1.7.1 is pinned by source release archive, exact tag commit, and locally built binary SHA-256 in provenance.json. COPYING is retained as LICENSE. The source archive includes source, documentation, and upstream tests. Build/configuration and upstream make-check logs are retained.

The original-adapter/index.mjs invokes the compiled original unchanged and inherits stdin/stdout/stderr and exit status. It is evaluator-only. Candidate checks invoke `node <candidate>/index.mjs` directly. All registered visible (24) and held-out (25) checks pass against the pinned original; each split covers all ten acceptance entries. The candidates will run our adapted public CLI probes, not the original's entire internal test suite.

Prefreeze baseline corrections are recorded by baseline-*.initial.json. One visible expected result was corrected from an array value to a stream; one held-out filter needed grouping parentheses to express its intended aggregate. Goals were not weakened; final baseline files are green before any agent build.

Evidence map: input-output/input-modes/exit-errors come from src/main.c and CLI tests; access/streams/construction/select-map/arithmetic/fallback-variables come from docs/content/manual/v1.7/manual.yml, parser grammar, src/execute.c and tests/jq.test; collection-builtins comes from src/builtin.c, src/builtin.jq and tests/jq.test. Requirements deliberately select only the stated grammar/flags. Runtime, formatting exclusions, numeric range, code-point length, and error-status assertions are explicit in the builder README. None of the original source/tests are disclosed in the bundle.

Recreate the original using the retained archive: extract into /tmp/agrestic-standalone5-cli, run `./configure --disable-maintainer-mode --with-oniguruma=builtin`, then `make -j4` inside jq-1.7.1. The adapter's binary path is in provenance.json. Additional reviewer probes can execute the adapter using review-reference.json; they must not inspect baseline/check files.

Upstream `make check` completed successfully: jq 8/8 test programs and bundled Oniguruma 14/14 test programs passed. These counts are upstream test programs, not individual assertions.
