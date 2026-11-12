#!/bin/sh
set -eu
E=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
P=$(dirname "$(dirname "$E")")
mkdir -p "$E/original-recheck"
tar xzf "$P/evaluator/original-snapshot.tar.gz" -C "$E/original-recheck"
node --version
node "$E/evaluator-probes.mjs" "$P/iteration-3/frozen" > "$E/probe-results.json"
node "$E/fixed-probes.mjs" "$E/original-recheck" --original > "$E/baseline-recheck.json"
node "$E/independent-probes.mjs" "$P/iteration-3/frozen" > "$E/extra-probe-results.json"
node "$E/independent-probes.mjs" "$E/original-recheck" --original > "$E/extra-baseline-recheck.json"
node "$E/independent-probes.mjs" "$P/iteration-3/frozen" > "$E/extra-confirmation.json"
