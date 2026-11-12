Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.

This is an externally dispatched filesystem handoff, not a provider CLI.

{
  "kind": "build",
  "attempt": 0,
  "project": "durable-queue",
  "model": "gpt-6.1-terra",
  "bundle": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/durable-queue/run/requirements",
  "workspace": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/durable-queue/run/work/build-0",
  "scopeGrounding": {
    "required": true,
    "fields": [
      "requirementQuote",
      "scopeJustification"
    ],
    "rule": "Each actionable finding must quote a nonempty exact substring of its cited acceptance entry and explain why README scope exclusions do not exclude the behavior. Read all bundle files. Do not inspect held-out checks or other attempts."
  },
  "instructions": "Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.",
  "requestHash": "28f6093f60245f3abe8046aac3f69ec0c8a0c81b6a4db18dc607996132f1da0d"
}
