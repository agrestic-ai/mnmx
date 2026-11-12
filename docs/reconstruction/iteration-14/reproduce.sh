#!/bin/sh
set -eu
artifact_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
export PATH=/Users/kyle/.nvm/versions/node/v26.13.0/bin:$PATH
replay_work=$(mktemp -d /private/tmp/agrestic14-reproduction-XXXXXX)
mkdir "$replay_work/candidate" "$replay_work/original" "$replay_work/instrumented" "$replay_work/evidence"
out="$replay_work/evidence"
cp "$artifact_dir/goal-clause-scaffold.json" "$out/goal-clause-scaffold.json"
tar -xzf "$artifact_dir/reconstruction.tar.gz" -C "$replay_work/candidate"
tar -xzf "$artifact_dir/reconstruction.tar.gz" -C "$replay_work/instrumented"
tar -xzf "$artifact_dir/original-snapshot.tar.gz" -C "$replay_work/original"
(cd "$replay_work/original" && npm ci --offline --ignore-scripts --no-audit --no-fund && npm run build && patch -p1 < "$artifact_dir/trusted-reporter-adapter.patch")
(cd "$replay_work/candidate" && npm ci --offline --ignore-scripts --no-audit --no-fund && npm test > "$out/shipped-tests.log" 2>&1)
(cd "$replay_work/instrumented" && npm ci --offline --ignore-scripts --no-audit --no-fund && npm run build)
(cd "$replay_work/original" && node --conditions=agrestic-source scripts/reconstruction/measure.ts "$replay_work/candidate" --out "$out/measurement.json")
(cd "$replay_work/original" && node --conditions=agrestic-source scripts/reconstruction/measure.ts "$replay_work/original" --out "$out/baseline.json")
for kind in candidate original; do
 node "$artifact_dir/../replay-11-13/shared-suite/run.mjs" "$artifact_dir/$kind-adapter.mjs" "$replay_work/$kind" "$out/$kind-probe-results.json" > "$out/$kind-probes.log" 2>&1
 node "$artifact_dir/../replay-11-13/shared-suite/run-extras.mjs" "$artifact_dir/$kind-extra-adapter.mjs" "$replay_work/$kind" "$out/$kind-extra-results.json" > "$out/$kind-extras.log" 2>&1
 node "$artifact_dir/../replay-11-13/shared-suite/default-selection.mjs" "$artifact_dir/$kind-default-adapter.mjs" "$replay_work/$kind" "$out/$kind-default-results.json" > "$out/$kind-default.log" 2>&1
done
node "$artifact_dir/instrument-v1.mjs" "$replay_work/instrumented" "$out/instrumentation"
node "$artifact_dir/../replay-11-13/shared-suite/run.mjs" "$artifact_dir/candidate-adapter.mjs" "$replay_work/instrumented" "$out/instrumented-probe-results.json" > "$out/instrumented-probes.log" 2>&1
node "$artifact_dir/../replay-11-13/shared-suite/run-extras.mjs" "$artifact_dir/candidate-extra-adapter.mjs" "$replay_work/instrumented" "$out/instrumented-extra-results.json" > "$out/instrumented-extras.log" 2>&1
node "$artifact_dir/../replay-11-13/shared-suite/default-selection.mjs" "$artifact_dir/candidate-default-adapter.mjs" "$replay_work/instrumented" "$out/instrumented-default-results.json" > "$out/instrumented-default.log" 2>&1
node "$artifact_dir/mutation-probes.mjs" "$replay_work/candidate" "$out" > "$out/mutation.log" 2>&1
node "$artifact_dir/revision-mutant-review.mjs" "$replay_work/candidate" "$out"
node "$artifact_dir/mutation-controls.mjs" "$replay_work/candidate" "$out" > "$out/mutation-controls.log" 2>&1
node "$artifact_dir/git-atomic-probe.mjs" "$replay_work/candidate" "$out/git-atomic-results.json" > "$out/git-atomic.log" 2>&1
node "$artifact_dir/goal-clause-inventory.mjs" "$replay_work/candidate" "$out/goal-clause-scaffold.json"
node "$artifact_dir/tag-inventory.mjs" "$replay_work/candidate" "$out"
node "$artifact_dir/cost-probes.mjs" "$replay_work/instrumented" "$out" > "$out/cost.log" 2>&1
node "$artifact_dir/cost-single-submit.mjs" "$replay_work/instrumented" "$out" > "$out/cost-single-submit.log" 2>&1
(cd "$replay_work/instrumented" && npm run build)
node "$artifact_dir/instrument.mjs" "$replay_work/instrumented" "$out/instrumentation-v2"
node "$artifact_dir/cost-complete.mjs" "$replay_work/instrumented" "$out" > "$out/cost-complete.log" 2>&1
node "$artifact_dir/../replay-11-13/shared-suite/run.mjs" "$artifact_dir/candidate-adapter.mjs" "$replay_work/instrumented" "$out/instrumented-v2-probe-results.json" > "$out/instrumented-v2-probes.log" 2>&1
node "$artifact_dir/../replay-11-13/shared-suite/run-extras.mjs" "$artifact_dir/candidate-extra-adapter.mjs" "$replay_work/instrumented" "$out/instrumented-v2-extra-results.json" > "$out/instrumented-v2-extras.log" 2>&1
node "$artifact_dir/../replay-11-13/shared-suite/default-selection.mjs" "$artifact_dir/candidate-default-adapter.mjs" "$replay_work/instrumented" "$out/instrumented-v2-default-results.json" > "$out/instrumented-v2-default.log" 2>&1
node "$artifact_dir/prepare-cost-control.mjs" "$replay_work/instrumented" "$replay_work/cost-control" "$out/cost-control"
node "$artifact_dir/cost-positive-control.mjs" "$replay_work/cost-control" "$out" > "$out/cost-positive-control.log" 2>&1
node "$artifact_dir/quality-audit.mjs" "$replay_work/candidate" "$out"
node "$artifact_dir/integrity.mjs" "$artifact_dir" "$replay_work/candidate" "$replay_work/instrumented" "$out/evaluation-integrity.json"
printf 'Complete evidence: %s\n' "$out"
