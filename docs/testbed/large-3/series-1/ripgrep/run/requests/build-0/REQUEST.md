Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.

This is an externally dispatched filesystem handoff, not a provider CLI.

{
  "kind": "build",
  "attempt": 0,
  "project": "ripgrep",
  "model": "gpt-6.1-terra",
  "responseSchema": {
    "common": {
      "requestHash": "exact request.requestHash",
      "model": "exact request.model",
      "agentId": "actual coordinator-dispatched agent identity"
    },
    "review": {
      "verdict": [
        "pass",
        "fail"
      ],
      "findings": "array; pass requires empty, fail requires at least one grounded finding",
      "reportPath": "absolute nonempty file inside reviewOutput"
    },
    "finding": [
      "goalId",
      "entryId",
      "classification",
      "expected",
      "observed",
      "evidence",
      "requirementQuote",
      "scopeJustification"
    ]
  },
  "submitHelper": "/Users/kyle/Code/agrestic/scripts/testbed/handoff-response.mjs",
  "maxResponseCorrections": 2,
  "bundle": "/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/requirements",
  "workspace": "/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/work/build-0",
  "scopeGrounding": {
    "required": true,
    "fields": [
      "requirementQuote",
      "scopeJustification"
    ],
    "rule": "Each actionable finding must quote a nonempty exact substring of its cited acceptance entry and explain why README scope exclusions do not exclude the behavior. Read all bundle files. Do not inspect held-out checks or other attempts."
  },
  "instructions": "Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.",
  "requestHash": "4f71a89fc3daf7d69dbf424cca7b53dc395c4f6694ddc60c8cf5702e04b8cb0a"
}
