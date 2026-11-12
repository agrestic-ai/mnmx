#!/bin/sh
set -eu
export PATH=/Users/kyle/.nvm/versions/node/v26.13.0/bin:$PATH
artifact=/Users/kyle/Code/agrestic/docs/reconstruction/iteration-14
work=/private/tmp/agrestic14-reproduction-ce5eMI
out=$work/evidence
node "$artifact/cost-single-submit.mjs" "$work/instrumented" "$out" > "$out/cost-single-submit.log" 2>&1
node "$artifact/integrity.mjs" "$artifact" "$work/candidate" "$work/instrumented-v2" "$out/evaluation-integrity.json"
node "$artifact/tag-inventory.mjs" "$work/candidate" "$out"
node "$artifact/quality-audit.mjs" "$work/candidate" "$out"
printf 'All reproduction evidence complete: %s\n' "$out"
