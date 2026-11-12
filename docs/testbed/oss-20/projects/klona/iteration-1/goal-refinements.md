# Next-cycle goal refinement

Stable clarification ID: klona-sparse-array-policy. Goal klona-core unchanged.

Sparse array holes may remain holes or become own undefined elements; preserve array length and indexed values. Hole ownership is not required.

Reason: original/candidate representation behavior is compatible with the stated scope but the old wording did not settle this edge. This documents compatibility rather than weakening a clear requirement. Only project-level bundle/README.md changed; iteration input, frozen candidate and fixed suite stay intact.
