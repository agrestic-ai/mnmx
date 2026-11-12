#!/bin/sh
set -eu
artifact_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if [ -d /Users/kyle/.nvm/versions/node/v26.13.0/bin ]; then export PATH=/Users/kyle/.nvm/versions/node/v26.13.0/bin:$PATH; fi
replay_work=$(mktemp -d)
mkdir "$replay_work/candidate" "$replay_work/original"
tar -xzf "$artifact_dir/reconstruction.tar.gz" -C "$replay_work/candidate"
tar -xzf "$artifact_dir/original-snapshot.tar.gz" -C "$replay_work/original"
(cd "$replay_work/original" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)
(cd "$replay_work/candidate" && npm ci --ignore-scripts --no-audit --no-fund)
(cd "$replay_work/original" && node --conditions=agrestic-source scripts/reconstruction/measure.ts "$replay_work/candidate" --out "$replay_work/measurement.json")
node "$artifact_dir/../replay-11-13/shared-suite/run.mjs" "$artifact_dir/candidate-adapter.mjs" "$replay_work/candidate" "$replay_work/candidate-results.json"
node "$artifact_dir/../replay-11-13/shared-suite/run.mjs" "$artifact_dir/original-adapter.mjs" "$replay_work/original" "$replay_work/original-results.json"
node "$artifact_dir/../replay-11-13/shared-suite/run-extras.mjs" "$artifact_dir/candidate-extra-adapter.mjs" "$replay_work/candidate" "$replay_work/candidate-extra-results.json"
node "$artifact_dir/../replay-11-13/shared-suite/run-extras.mjs" "$artifact_dir/original-extra-adapter.mjs" "$replay_work/original" "$replay_work/original-extra-results.json"
node "$artifact_dir/../replay-11-13/shared-suite/default-selection.mjs" "$artifact_dir/candidate-default-adapter.mjs" "$replay_work/candidate" "$replay_work/candidate-default-results.json"
node "$artifact_dir/../replay-11-13/shared-suite/default-selection.mjs" "$artifact_dir/original-default-adapter.mjs" "$replay_work/original" "$replay_work/original-default-results.json"
printf 'Results: %s\n' "$replay_work"
