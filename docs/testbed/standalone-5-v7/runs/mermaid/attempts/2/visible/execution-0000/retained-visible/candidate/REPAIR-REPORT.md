# Repair report

The failure class in mermaid-renderer / flow was splitting a string by UTF-16 code units when wrapping a long word. A break between the two code units of a supplementary Unicode character created unpaired surrogates, which became replacement characters on UTF-8 serialization. The shared wrapping function now counts and slices Unicode code points, preserving characters at every wrap boundary.

Related scope audited: mermaid-renderer / flow includes quoted and unquoted node labels, rectangle and diamond shapes, and literal arrow text; mermaid-renderer / direction requires long labels within the viewport; mermaid-renderer / notes uses the same wrapping function for notes and loops; mermaid-renderer / errors and isolation require malformed input to reject and subsequent renders to remain independent. The parser and render state were not changed.

Executed evidence:

- `node --check artifact/renderer.js` — passed.
- `node /tmp/repair-check.mjs` — passed browser checks for short and boundary-crossing emoji, consecutive emoji, an 80-code-point emoji label, quoted rectangle and diamond semicolons, long vertical flow and right-note viewport bounds, short and long loop labels, sequence note Unicode, quoted arrow text, malformed input rejection, and a successful render after errors. These checks cover the supplied retained cases with equivalent targeted assertions; the supplied probe scripts were not executed verbatim.

No unresolved limitation specific to this repair is known. The checks do not establish behavior for every possible input.
