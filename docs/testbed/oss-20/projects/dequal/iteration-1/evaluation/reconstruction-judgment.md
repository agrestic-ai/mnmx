# Independent reconstruction judgment

## Mechanical evidence

Candidate: 10/10 unchanged fixed probes and 3/3 independent additional probes pass. Original archive recheck through the supplied adapter: 10/10 fixed and 3/3 extra pass. Results are plain arrays with stable identities. No failing probe requires reproduction. package.json declares type=module and index.js imports directly; no dependencies or engine imports are required. Commands and runtime version are in commands.log. fixed-probes.mjs preserves the exact evaluated fixed source.

## Qualitative judgment

Scalar rules, key ownership, length/order, container type boundaries and unordered deep Map/Set matching agree. Binary type boundaries, nested negative Map values and frozen nested NaN/signed zero inputs pass. Duplicate structurally equal collection members and custom prototypes remain excluded. No material ambiguity found.

This supports successful reconstruction of the declared scope, with behavioral rather than implementation equivalence. Review includes the full goal statement and direct source inspection after plan creation; excluded distribution formats, performance and unsupported input contracts are not imposed. No baseline defects, evaluator assumptions causing failures, or engine changes are evidenced. These tests do not prove all possible inputs. The separate extra-cases and independent-probes retain next-cycle regressions without changing the fixed suite.
