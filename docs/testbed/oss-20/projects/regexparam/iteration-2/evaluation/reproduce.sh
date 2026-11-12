#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
original_dir=$(mktemp -d /tmp/replay-original.XXXXXX)
trap 'rm -rf "$original_dir"' EXIT
node iteration-2/evaluation/stable-probes.mjs iteration-2/frozen > iteration-2/evaluation/probe-results.json
tar -xzf evaluator/original-snapshot.tar.gz -C "$original_dir"
node iteration-2/evaluation/original-adapter.mjs "$original_dir" > iteration-2/evaluation/baseline-recheck.json
node iteration-2/evaluation/independent-probes.mjs "$PWD/iteration-2/frozen/index.js" > iteration-2/evaluation/extra-probe-results.json
node iteration-2/evaluation/original-extra-runner.mjs "$original_dir" > iteration-2/evaluation/extra-baseline-recheck.json
