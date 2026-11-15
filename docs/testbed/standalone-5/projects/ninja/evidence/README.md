# Ninja pinned-original evidence

Ninja 1.12.1 is pinned by codeload release-tag archive, exact commit, and locally built binary SHA-256 in provenance.json. COPYING is retained as LICENSE. Build output is retained. Bootstrap uses `python3 configure.py --bootstrap` in the extracted source and requires a C++ compiler.

The original-adapter/index.mjs invokes the compiled original unchanged with the caller's working directory and streams. Candidate checks invoke `node <candidate>/index.mjs` in disposable build fixtures. Both registered splits pass 20/20 cases and cover all ten acceptance entries. Held-out cases use separate fixture names/payloads and their results are withheld until live building ends. No source files or probes are builder input.

The original's internal C++ unit suite was not executed: this bootstrap build does not define the ninja_test target, and no CMake/GTest environment was installed. The failed invocation is retained in upstream-test-build.log/upstream-tests.log. Our executable CLI compatibility probes are independently authored; we do not claim to have run upstream unit tests against candidates.

Evidence map: manifest and variable scope from doc/manual.asciidoc and src/manifest_parser.cc; graph/phony/multi-output from src/graph.cc and src/build_test.cc; incremental/command-change from src/build.cc and src/build_log.cc; implicit/order-only/depfile from src/graph.cc, src/depfile_parser.cc and build tests; parallel/failure/dry-run from src/build.cc and CLI execution. The scope omits Ninja's internal log format, special rule features and diagnostic formatting while retaining observable command side effects and rebuild behavior.

Extract the retained archive into /tmp/agrestic-standalone5-cli and run `python3 configure.py --bootstrap` inside ninja-1.12.1. The adapter points at that built binary. Reviewer supplemental probes should use review-reference.json and independent disposable fixtures, never the source tree or frozen candidate directory.
