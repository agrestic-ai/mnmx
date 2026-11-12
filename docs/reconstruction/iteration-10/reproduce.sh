#!/bin/sh
set -eu
artifact_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
replay_work=$(mktemp -d)
mkdir "$replay_work/candidate" "$replay_work/original"
tar -xzf "$artifact_dir/reconstruction.tar.gz" -C "$replay_work/candidate"
tar -xzf "$artifact_dir/original-snapshot.tar.gz" -C "$replay_work/original"
(cd "$replay_work/original" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)
(cd "$replay_work/candidate" && npm ci --ignore-scripts --no-audit --no-fund)
(cd "$replay_work/original" && node --conditions=agrestic-source scripts/reconstruction/measure.ts "$replay_work/candidate" --out "$replay_work/measurement.json")
node "$artifact_dir/../replay-7-9/shared-suite/run.mjs" "$artifact_dir/candidate-adapter.mjs" "$replay_work/candidate" "$replay_work/candidate-results.json"
node "$artifact_dir/../replay-7-9/shared-suite/run.mjs" "$artifact_dir/original-adapter.mjs" "$replay_work/original" "$replay_work/original-results.json"
node "$artifact_dir/candidate-extra.mjs" "$replay_work/candidate" "$replay_work/candidate-extra-results.json"
node "$artifact_dir/original-extra.mjs" "$replay_work/original" "$replay_work/original-extra-results.json"
printf 'Results: %s\n' "$replay_work"
