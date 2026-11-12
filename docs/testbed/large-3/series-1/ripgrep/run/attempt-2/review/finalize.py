import pathlib,json
base=pathlib.Path('/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/attempt-2/review')
e=json.loads((base/'evidence.json').read_text()); bad=[x for x in e['results'] if not x['equal']]
report='''# Independent review: fail

All files in the fixed requirements bundle were read before candidate inspection; plan.md was written first. Compared the frozen candidate against /tmp/ripgrep-14.1.1/target/release/rg in temporary UTF-8 fixtures. Every final comparison used --sort path. No candidate edits, target wrapping, held-out checks, other attempts or evaluator internals were used.

34 differential commands covered Unicode word/digit/space classes and complements inside brackets, POSIX classes, Unicode properties, combining-mark word boundaries and -w, valid bracket syntax, -o with context across files, inversion/context combinations, and local .ignore traversal. 29 matched and 5 failed, all in bracket class parsing. Unsorted preliminary context output had differing upstream file order; deterministic reruns passed and those preliminary observations are not findings.

Actionable finding: valid character class syntax is not implemented correctly. `[]a]` should match a or literal ], but exits 2 with empty-class diagnostics. `[[ab]c]` and `[a-z&&[^b]]` are rejected; `[a&&b]` matches a and b although its intersection is empty; `[a-z--b]` includes b and unrelated punctuation. These are ordinary default-engine class constructs within the core character-class acceptance, with no PCRE, lookaround or backreferences. Evidence includes exact argv, exit statuses and output for every probe in evidence.json. Fixture generation and executable comparison procedure are in probe.py.

The fixed Unicode class complements and combining-mark boundary cases passed this review's probes. This finite review is not a claim of full conformance.
'''
(base/'report.md').write_text(report)
f=dict(goalId='ripgrep-cli',entryId='core',classification='behavioral-mismatch',expected='Valid default-engine character classes preserve ripgrep semantics: []a] matches a or ]; [[ab]c] unions nested classes; [a&&b] matches nothing; [a-z&&[^b]] and [a-z--b] exclude b.',observed='[]a], [[ab]c] and [a-z&&[^b]] exit 2. [a&&b] selects a and b with exit 0 instead of no matches/exit 1. [a-z--b] also selects b, -, ], and _.',evidence=str(base/'evidence.json'),requirementQuote='Regex supports anchors, alternation, grouping, character classes, quantifiers and Unicode-aware matching.',scopeJustification='These use ordinary ripgrep 14.1.1 default regex character classes on UTF-8 small regular files. README explicitly requires character classes and excludes PCRE2/lookaround/backreferences, none of which these patterns use. Deterministic --sort path removes file-order ambiguity.')
r=dict(requestHash='2f34fe63d6879200f640c6efd1056ddd7843ac698c1ad5dc0e84cac288ce0a3a',model='gpt-6.1-sol',agentId='/root/large_rg_review2',verdict='fail',findings=[f],reportPath=str(base/'report.md'))
(base/'submission.json').write_text(json.dumps(r,indent=2)+'\n')
print(len(e['results']),len(bad))
