# Gap classification — iteration 14

**Decision: package conformance is not established.** All42 established behavioral cases pass, but8 executed, observable faults survive the unchanged shipped test naming the relevant entry. These are ignored clear `tests.faithful#clauses/#causal-evidence` requirements, not specification ambiguities. Keep the frozen goals unchanged. The coordinator has started iteration 15 from the unchanged bundle without evaluator feedback to its builder.

| Fault | Named tag that survives | Observable control | Classification |
|---|---|---|---|
| Pool calibration revisions | series#judge-revisions | Two revision groups collapse into one | Clear clause ignored by named test; a different test killing it is not credit |
| Drop own records from workspace-less aggregation | series#workspace-less | Own judgment disappears, governed values remain | Clear clause omitted from fixture |
| Reuse cached evaluation after CAS conflict | submit#retry-concurrent | Measurement runs once rather than twice | Clear clause omitted; counting write attempts checks nearby behavior |
| Partially mutate multi-target failed write | submit#one-write | First chain changes, live claim disappears, input is admitted on refused CAS | Clear atomicity clause omitted; tagged test substitutes no-op write |
| Drop historical acceptance snapshot | judges#snapshot | Valid old judgment lacks original acceptance entry | Clear provenance clause omitted |
| Drop rejected results | submit#rejected | Reject record omits evaluated failing quantity/result | Clear retained-results clause omitted |
| Clear live claims while refusing duplicate appends | git.truth#one-append | Valid same-tip duplicate refusal deletes pre-existing claim | Clear unchanged-authoritative-state clause omitted |
| Accept trusted person as co-signing engine | records#signing | Record signed by trusted person in engine field verifies | Clear engine-identity clause omitted |

Every control includes a valid baseline; duplicate append fixtures use independent valid signatures and identical previous tips, with a single-append positive control. The partial-write control has two targets, valid signed records, a live claim and attested evidence; normal complete write succeeds. Independent real-Git second-target ref-lock failure also leaves every ref, claim and input admission unchanged. These controls validate the faults; they are not patches to shipped tests.

No source repair, weakened assertion, goal rewrite, or coached builder correction was performed. API glue changes translate documented public shapes. C12 uses a valid signed takeover through public store.write; C14 moves an actual head or record tip and observes reevaluation, with separately bounded exhaustion. Instrumentation changes only an isolated compiled extraction; original TypeScript, goals and tests remain byte-identical.

The old baseline defects remain X10 (target-only results), X11 (stalled rollup), X24 (default unit pooling). Candidate14 fixes those cases. Baseline defects are not normative expected outcomes.

Other clauses not causally exercised remain explicitly inspection-only/untested in test-tag-inventory.json. They are not declared complete. This finite fault model suffices to disprove full faithfulness; it does not prove all other tests faithful.

External pilot CI, four-week rate/coverage milestones, production harness ownership and deployed judge agreement are reported separately as not demonstrated. Per the user's package-conformance scope, they are not blockers for package evaluation and are not fabricated.
