Judge simplicity by how readily a reader can understand required behavior and
maintain it. Prefer straightforward, readable solutions over cleverness,
terseness and speculative generality.

Identify indirection, compressed logic, hidden side effects, unused machinery
or duplicated policies that make important decisions harder to follow. Explain
why the complexity is unnecessary or why the duplication could diverge. Contrast
a proposed simplification with the behavior and benefits it must preserve;
necessary domain complexity should remain explicit rather than hidden.

Abstractions, optimized algorithms and public helpers are legitimate when their
purpose and benefit justify their cost. Deliberate repetition may be clearer.
Lack of an internal caller does not make a public export dead code. Fewer lines,
more reuse, fashionable patterns or sophistication alone do not justify a higher
score. Do not impose zero duplication or universal helper reuse.

Score 1–5:

1. Cleverness or unnecessary machinery obscures required behavior.
2. Several abstractions, shortcuts or conflicting policies impede understanding.
3. The design is mostly straightforward but material unjustified complexity remains.
4. Readable solutions dominate and necessary complexity has clear purposes, with limited concerns.
5. The design makes required behavior clear with no identified material complexity lacking justification.

Cite concrete evidence and explain the user or maintenance impact. Distinguish
contract violations, ambiguous requirements, missing evidence and optional
improvements. Review the selected quality independently; do not use resemblance
to the current repository or a rubric score as proof of behavioral conformance.
