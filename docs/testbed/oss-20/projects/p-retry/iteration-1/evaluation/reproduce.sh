#!/bin/sh
set -eu
project=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
original=$(mktemp -d)
tar -xzf "$project/evaluator/original-snapshot.tar.gz" -C "$original"
mkdir -p "$original/node_modules/is-network-error"
tar -xzf "$project/evaluator/is-network-error-1.3.2.tar.gz" -C "$original/node_modules/is-network-error"
node "$project/iteration-1/evaluation/stable-probes.mjs" "$project/iteration-1/frozen"
node "$project/iteration-1/evaluation/stable-probes.mjs" "$original"
node "$project/iteration-1/evaluation/independent-probes.mjs" "$project/iteration-1/frozen"
node "$project/iteration-1/evaluation/independent-probes.mjs" "$original"
