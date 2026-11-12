Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.

This is an externally dispatched filesystem handoff, not a provider CLI.

{
  "kind": "build",
  "attempt": 0,
  "project": "stateful-service",
  "model": "gpt-6.1-terra",
  "bundle": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/requirements",
  "workspace": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/work/build-0",
  "scopeGrounding": {
    "required": true,
    "fields": [
      "requirementQuote",
      "scopeJustification"
    ],
    "rule": "Each actionable finding must quote a nonempty exact substring of its cited acceptance entry and explain why README scope exclusions do not exclude the behavior. Read all bundle files. Do not inspect held-out checks or other attempts."
  },
  "instructions": "Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.",
  "requestHash": "0e65bff0f4641ea75a2bc6c4beddde25ca49b5dd368d8e679c408ebb6decf299"
}
