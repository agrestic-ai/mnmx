# Independent reconstruction judgment

## Mechanical evidence

Candidate: 10/10 unchanged fixed probes and 3/3 independent additional probes pass. Original archive recheck through the supplied adapter: 10/10 fixed and 3/3 extra pass. Results are plain arrays with stable identities. No failing probe requires reproduction. package.json declares type=module and index.js imports directly; no dependencies or engine imports are required. Commands and runtime version are in commands.log. fixed-probes.mjs preserves the exact evaluated fixed source.

## Qualitative judgment

Normal JavaScript property lookup, empty string segments, numeric array segments and frozen inputs agree. Undefined path TypeError is an explicit chosen contract, not a new ambiguity. Defaults and terminal identity remain intact. No material ambiguity found.

This supports successful reconstruction of the declared scope, with behavioral rather than implementation equivalence. Review includes the full goal statement and direct source inspection after plan creation; excluded distribution formats, performance and unsupported input contracts are not imposed. No baseline defects, evaluator assumptions causing failures, or engine changes are evidenced. These tests do not prove all possible inputs. The separate extra-cases and independent-probes retain next-cycle regressions without changing the fixed suite.
