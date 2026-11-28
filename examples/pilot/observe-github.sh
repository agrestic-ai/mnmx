#!/usr/bin/env bash
# Record exact-commit conclusions from one push workflow on GitHub.com.
set -euo pipefail
if [[ $# != 7 ]]; then
  echo 'Usage: observe-github.sh STATE LOCAL_REPO OWNER/REPO WORKFLOW.yml BRANCH FROM_EXCLUSIVE TO_INCLUSIVE' >&2
  exit 2
fi
state=$1
source_repo=$(cd "$2" && pwd -P)
project=$3
workflow=$4
branch=$5
base=$6
tip=$7
[[ $project =~ ^[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$ && $workflow =~ ^[a-zA-Z0-9_.-]+$ ]]
git -C "$source_repo" merge-base --is-ancestor "$base" "$tip"
# Capture the list before writing. A failed Git or API query exits the collector.
commits=$(git -C "$source_repo" rev-list --first-parent --reverse "$base..$tip")
for sha in $commits; do
  # Keep the newest push run for this workflow and commit. GH returns newest first.
  row=$(gh api --hostname github.com --method GET "repos/$project/actions/workflows/$workflow/runs" \
    -f "head_sha=$sha" -f "branch=$branch" -f event=push -F per_page=1 \
    --jq '.workflow_runs[] | [.id, .run_attempt, .status, (.conclusion // "pending"), .head_sha] | @tsv')
  result=unknown
  run=missing-$workflow
  if [[ -n $row ]]; then
    IFS=$'\t' read -r run_id attempt status conclusion head_sha <<< "$row"
    [[ $head_sha == "$sha" && $run_id =~ ^[0-9]+$ && $attempt =~ ^[0-9]+$ ]]
    run="gh-$run_id-$attempt"
    if [[ $status == completed ]]; then
      case "$conclusion" in
        success) result=pass ;;
        failure) result=fail ;;
      esac
    else
      run="$run-pending"
    fi
  fi
  mnmx pilot record "$state" "$source_repo" "$sha" "$run" "$result"
done
