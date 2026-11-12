# Independent recovery review: p-map, attempt 1

Verdict: pass. No actionable findings.

Read the complete immutable README and all goal entries before inspecting source. The plan is retained in plan.md. Executed all registered measurement.evidenceIdentity.suiteCommands against an independent temporary copy of the frozen candidate. No upstream or other solved implementation was inspected. Frozen candidates, requirements, probes, and history were unchanged.

Both stable and extra suites pass: 11/11 stable and 3/3 extra. Exact argv, temporary paths, exit codes, stdout JSON case verdicts, and stderr are preserved in rerun.json, clone.json, stable.stdout.json, extra.stdout.json, and the corresponding stderr logs. Case statuses were inspected independently of process exit status.

comparison.json compares every identical registered case ID with attempt 0: [{"id": "E03", "goalId": "p-map-aggregate", "entryId": "aggregate", "attempt0": "fail", "attempt1": "pass"}]. All 13 previously passing cases remain passing; the single previously failing case now passes. No registered regression.

The prior p-map-aggregate / aggregate defect dropped undefined rejection reasons. It is reproduced in attempt 0 and repaired in attempt 1. Nine rejection reasons (undefined, false, null, 0, empty string, NaN, symbol, object, Error) retain identity in default rejection and aggregate mode. Mixed failures completing in reverse order retain all four reasons in input order. All items are visited with stopOnError false. Source inspection confirms presence-based sparse error selection, preserving explicitly stored undefined. C11 mid-flight abort exceeds the explicit already-aborted goal; its passing outcome adds no scope requirement.

nearby.mjs is a replayable independent reproduction, with commands in nearby-commands.json and outputs in nearby-attempt-0.json and nearby-attempt-1.json. All 19 nearby checks pass on attempt 1. The original prior-review reproduction also passes; its exact command and captured output are in prior-repro-command.json and prior-repro.log.

This is feedback-assisted repair after a real implementation defect, on unchanged acceptance and registered suites. It is distinct from correcting reviewer false positives in the primary track and must not be counted as an initial primary-track pass. These checks support the scoped verdict, not exhaustive correctness outside the fixed requirements.
