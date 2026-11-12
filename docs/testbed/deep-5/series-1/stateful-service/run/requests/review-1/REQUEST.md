Read every file in the fixed bundle, including README scope and exclusions, before inspecting the candidate. Independently review the frozen candidate against unchanged goal acceptance. Excluded or unspecified behavior is an observation, not an actionable finding. Write evidence and a report only inside reviewOutput. Mechanical results are separate evidence. Cite existing goalId and entryId in every actionable finding. Write response.json beside this request after completion.

This is an externally dispatched filesystem handoff, not a provider CLI.

{
  "kind": "review",
  "attempt": 1,
  "project": "stateful-service",
  "model": "gpt-6.1-sol",
  "bundle": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/requirements",
  "candidate": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/attempt-1/check/attempt-0/candidate",
  "results": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/attempt-1/check/attempt-0/results.json",
  "measurement": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/attempt-1/check/attempt-0/measurement.json",
  "reviewOutput": "/Users/kyle/Code/agrestic/docs/testbed/deep-5/series-1/stateful-service/run/attempt-1/review",
  "scopeGrounding": {
    "required": true,
    "fields": [
      "requirementQuote",
      "scopeJustification"
    ],
    "rule": "Each actionable finding must quote a nonempty exact substring of its cited acceptance entry and explain why README scope exclusions do not exclude the behavior. Read all bundle files. Do not inspect held-out checks or other attempts."
  },
  "instructions": "Read every file in the fixed bundle, including README scope and exclusions, before inspecting the candidate. Independently review the frozen candidate against unchanged goal acceptance. Excluded or unspecified behavior is an observation, not an actionable finding. Write evidence and a report only inside reviewOutput. Mechanical results are separate evidence. Cite existing goalId and entryId in every actionable finding. Write response.json beside this request after completion.",
  "requestHash": "a2fa20d9902bf0223e6b9988c7dc420e374264f44ae683e82a6d319cc4ace6c5"
}
