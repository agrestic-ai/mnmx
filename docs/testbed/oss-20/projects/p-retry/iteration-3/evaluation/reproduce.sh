#!/bin/sh
set -eu
project=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
evaluation="$project/iteration-3/evaluation"
original=$(mktemp -d)
trap 'rm -rf "$original"' EXIT
tar -xzf "$project/evaluator/original-snapshot.tar.gz" -C "$original"
mkdir -p "$original/node_modules/is-network-error"
tar -xzf "$project/evaluator/is-network-error-1.3.2.tar.gz" -C "$original/node_modules/is-network-error"
node "$project/evaluator/probes.mjs" "$project/iteration-3/frozen" > "$evaluation/probe-results.json"
node "$project/evaluator/probes.mjs" "$original" > "$evaluation/baseline-recheck.json"
node "$evaluation/independent-probes.mjs" "$project/iteration-3/frozen" > "$evaluation/extra-probe-results.json"
node "$evaluation/independent-probes.mjs" "$original" > "$evaluation/extra-baseline-recheck.json"
node --input-type=module - "$evaluation" "$project/iteration-3/frozen" "$original" <<'JS'
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
const [dir,frozen,original]=process.argv.slice(2);
const {run}=await import(pathToFileURL(`${dir}/next-cycle-regression-probes.mjs`));
for(const [file,target] of [['extra-probe-results.json',frozen],['extra-baseline-recheck.json',original]]) {
const path=`${dir}/${file}`;fs.writeFileSync(path,JSON.stringify([...JSON.parse(fs.readFileSync(path)),...await run(target)],null,2)+'\n');
}
JS
