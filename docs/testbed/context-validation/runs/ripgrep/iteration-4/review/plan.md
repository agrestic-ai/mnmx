# Ripgrep iteration 4 independent evaluation plan

This plan uses the iteration 4 goals bundle and evaluator-only v3 suite. It precedes access to the candidate, builder report, and current measurements.

- Verify the complete bundle against its input manifest. Verify the reconstruction archive digest and use a clean extracted copy for probes. Check the v3 suite identity and compare its recorded 86 cases with executed results and the pinned ripgrep 14.1.1 baseline.
- Exercise the declared Node CLI with isolated file and stdin fixtures. Check exit status, stdout bytes and stderr across visible, heldout, breadth and independent splits. Reproduce each non-pass with the same case or a minimal fixture. Review v3 leading-class-bracket, nested-quantifier and duplicate-capture-name cases against the regex and diagnostic requirements.
- Confirm coverage and status for Unicode classes and word boundaries, ordered repeated patterns, literal CR and NUL preservation, explicit versus discovered path order, context across files, and the interactions among ignore layers, rooted globs and repository boundaries. Treat the explicit nonempty-only substring requirement as authoritative in B02.
- Probe uncovered supported regex or traversal combinations, prioritizing POSIX small UTF-8 fixtures, default and -o selection status, local ignore-file precedence, and binary handling in recursive versus explicit paths. Use the pinned reference where available. Report broader regex syntax or option combinations as ambiguous when the bundle leaves support undecided.
- Record per-case status and goal entry, the comparable baseline result, reproduction evidence, and any scope assumptions. Report clarity observations separately from measured compatibility.
