Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.

This is an externally dispatched filesystem handoff, not a provider CLI.

{
  "kind": "build",
  "attempt": 0,
  "project": "incremental-build",
  "model": "gpt-6.1-terra",
  "bundle": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/incremental-build/run/requirements",
  "workspace": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/incremental-build/run/work/build-0",
  "scopeGrounding": {
    "required": true,
    "fields": [
      "requirementQuote",
      "scopeJustification"
    ],
    "rule": "Each actionable finding must quote a nonempty exact substring of its cited acceptance entry and explain why README scope exclusions do not exclude the behavior. Read all bundle files. Do not inspect held-out checks or other attempts."
  },
  "instructions": "Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.",
  "requestHash": "c76ab320bbb7b121f7f7c39ff931a7db16c2b4b3515de047fa3d6cf131170669"
}
