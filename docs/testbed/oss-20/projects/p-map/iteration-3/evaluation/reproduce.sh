#!/bin/sh
set -eu
project=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
evaluation="$project/iteration-3/evaluation"
original=$(mktemp -d)
trap 'rm -rf "$original"' EXIT
tar -xzf "$project/evaluator/original-snapshot.tar.gz" -C "$original"
node "$project/evaluator/probes.mjs" "$project/iteration-3/frozen" > "$evaluation/probe-results.json"
node "$project/evaluator/probes.mjs" "$original" > "$evaluation/baseline-recheck.json"
node "$evaluation/independent-probes.mjs" "$project/iteration-3/frozen" > "$evaluation/extra-probe-results.json"
node "$evaluation/independent-probes.mjs" "$original" > "$evaluation/extra-baseline-recheck.json"
