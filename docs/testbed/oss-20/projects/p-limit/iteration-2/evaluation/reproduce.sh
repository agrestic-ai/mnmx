#!/bin/sh
set -eu
project=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
original=$(mktemp -d)
tar -xzf "$project/evaluator/original-snapshot.tar.gz" -C "$original"
mkdir -p "$original/node_modules/yocto-queue"
tar -xzf "$project/../yocto-queue/evaluator/original-snapshot.tar.gz" -C "$original/node_modules/yocto-queue"
node "$project/iteration-2/evaluation/stable-probes.mjs" "$project/iteration-2/frozen"
node "$project/iteration-2/evaluation/stable-probes.mjs" "$original"
node "$project/iteration-2/evaluation/independent-probes.mjs" "$project/iteration-2/frozen"
node "$project/iteration-2/evaluation/independent-probes.mjs" "$original"
