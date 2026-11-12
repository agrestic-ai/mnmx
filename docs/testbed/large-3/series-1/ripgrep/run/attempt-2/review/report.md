# Independent review: fail

All files in the fixed requirements bundle were read before candidate inspection; plan.md was written first. Compared the frozen candidate against /tmp/ripgrep-14.1.1/target/release/rg in temporary UTF-8 fixtures. Every final comparison used --sort path. No candidate edits, target wrapping, held-out checks, other attempts or evaluator internals were used.

34 differential commands covered Unicode word/digit/space classes and complements inside brackets, POSIX classes, Unicode properties, combining-mark word boundaries and -w, valid bracket syntax, -o with context across files, inversion/context combinations, and local .ignore traversal. 29 matched and 5 failed, all in bracket class parsing. Unsorted preliminary context output had differing upstream file order; deterministic reruns passed and those preliminary observations are not findings.

Actionable finding: valid character class syntax is not implemented correctly. `[]a]` should match a or literal ], but exits 2 with empty-class diagnostics. `[[ab]c]` and `[a-z&&[^b]]` are rejected; `[a&&b]` matches a and b although its intersection is empty; `[a-z--b]` includes b and unrelated punctuation. These are ordinary default-engine class constructs within the core character-class acceptance, with no PCRE, lookaround or backreferences. Evidence includes exact argv, exit statuses and output for every probe in evidence.json. Fixture generation and executable comparison procedure are in probe.py.

The fixed Unicode class complements and combining-mark boundary cases passed this review's probes. This finite review is not a claim of full conformance.
