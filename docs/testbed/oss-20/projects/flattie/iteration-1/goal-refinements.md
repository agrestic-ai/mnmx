# Next-cycle goal refinement

Stable clarification ID: flattie-empty-key-prefix. Goal flattie-core unchanged.

For compatibility, an empty accumulated prefix contributes no separator: flattie({"":{a:1}}) returns {a:1}. Empty string leaf keys remain empty keys.

Reason: original/candidate representation behavior is compatible with the stated scope but the old wording did not settle this edge. This documents compatibility rather than weakening a clear requirement. Only project-level bundle/README.md changed; iteration input, frozen candidate and fixed suite stay intact.
