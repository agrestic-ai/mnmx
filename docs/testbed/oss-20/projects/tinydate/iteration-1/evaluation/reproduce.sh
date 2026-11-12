#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
original_dir=$(mktemp -d /tmp/replay-original.XXXXXX)
trap 'rm -rf "$original_dir"' EXIT
node evaluator/probes.mjs iteration-1/frozen > iteration-1/evaluation/probe-results.json
tar -xzf evaluator/original-snapshot.tar.gz -C "$original_dir"
node evaluator/original-adapter.mjs "$original_dir" > iteration-1/evaluation/baseline-recheck.json
node iteration-1/evaluation/independent-probes.mjs "$PWD/iteration-1/frozen/index.js" > iteration-1/evaluation/extra-probe-results.json
node iteration-1/evaluation/original-extra-runner.mjs "$original_dir" > iteration-1/evaluation/extra-baseline-recheck.json
