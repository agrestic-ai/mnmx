# Goal refinements, v2

Goal and acceptance-entry IDs remain unchanged.

- **flow/isolation — lexical ambiguity clarified:** numeric IDs and ordinary apostrophes are allowed; quoted arrow-like text remains a label. Scope stays flowchart/sequence rather than all Mermaid grammar.
- **direction/notes — existing readability made measurable:** labels up to 80 characters must fit the viewport without overlap; wrapping is acceptable.
- **notes — evaluator assumption removed:** a visible loop label can share its text node with `loop` or brackets. V1's separate exact-text requirement was not in the goal. Case 12 is versioned `-v2`; the old case is retained in v1 unchanged.
- **errors — existing malformed-bracket obligation clarified:** unmatched delimiters are rejected, not swallowed by permissive label parsing.

New 17–22 cases cover long directional labels, numeric IDs/apostrophes, quoted edge-like text, malformed delimiters, long notes and cross-kind render isolation. Held-out workflows vary directions, graph topology, message order and note placement.
