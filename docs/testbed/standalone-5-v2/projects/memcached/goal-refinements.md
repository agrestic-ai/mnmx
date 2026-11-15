# Version 2 goal and check refinements

Original: same pinned upstream release and adapter as version 1. No original implementation is included in builder goals.

- Decided the previously ambiguous text grammar explicitly in favor of interoperable behavior of the pinned public protocol: leading/repeated/trailing ASCII spaces, zero-padded decimal arguments, canonical retrieval header fields, and numeric CAS equivalence.
- Kept payload parsing byte-exact and excluded tabs rather than inventing unlimited whitespace semantics. Specified duplicate-key retrieval already exercised by paired review probes.
- Added six visible formatting/protocol probes and six held-out workflows combining conditional failures, CAS, noreply pipelines, duplication, binary framing and mutation state. Existing twenty-case splits remain untouched.

All changes happen before the version 2 build. Version 1 goals, candidates, checks and reports remain unchanged. Successful original baselines are recorded under evidence/.
