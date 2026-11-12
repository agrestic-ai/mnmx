# mri independent review plan

The bundle defines the default ESM parser and the parse and options contracts in `mri-parse` and `mri-options`. The stable, historical independent, and breadth probes cover long values, short groups, coercion, repetition, negation, terminators, declared types, aliases, defaults, and an unknown callback that stops parsing. The pinned-original alias accumulation defect remains a baseline finding.

Exercise several requirements in the same argv, including alias/default/type combinations, short group repetition, short-group unknown handling with an exact callback value, typed boolean pushback ahead of a terminator, and normal signed numeric values as a scope boundary if the wording leaves tokenization open. Keep nested or malicious property names, options reuse, unusual empty assignments, and parser extensions outside the verdict.

Run the registered suites against the verified frozen candidate and a digest-verified extraction of the pinned original. Execute extra goal-derived probes against both, reproduce any failures separately, and classify them with the frozen requirements.
