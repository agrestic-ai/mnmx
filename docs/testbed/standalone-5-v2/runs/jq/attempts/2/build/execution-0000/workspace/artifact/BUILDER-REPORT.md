Implemented a self-contained Node.js filter parser, stream evaluator, JSON input reader, and CLI flags. The implementation covers the specified expression and builtin subset; excluded jq features are not implemented.

Tests: exercised stream arithmetic, property access, mapping, fallback, argument binding, input modes, Unicode sorting, and error exit behavior with Node.js.

Repair: object field expressions now accept unparenthesized pipes while commas still separate fields. Verified the retained pipe case, its parenthesized control, nested array construction, stream arithmetic, selection, and fallback (six checks passed).

Repair: distinguish the end-of-input token from an identifier named EOF, so whitespace after a dot cannot hide trailing identifiers. Verified both dot-adjacency cases and the retained object-field pipe check.
