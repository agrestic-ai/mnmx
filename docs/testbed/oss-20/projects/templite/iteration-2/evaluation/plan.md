# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- templite-C01 → templite-render: Simple object placeholder interpolation preserves surrounding literal text.
- templite-C02 → templite-render: Array indices can supply placeholder values.
- templite-C03 → templite-render: Dot paths traverse nested objects and arrays.
- templite-C04 → templite-render: Whitespace surrounding path text is ignored.
- templite-C05 → templite-render: Unresolved paths and null/undefined values produce empty text.
- templite-C06 → templite-render: Resolved zero and false interpolate as their string values.
- templite-C07 → templite-render: Every repeated placeholder is replaced.
- templite-C08 → templite-render: Literal newlines and unmatched single braces are preserved.
- templite-C09 → templite-render: Interpolation performs ordinary string conversion without HTML escaping.
- templite-C10 → templite-render: Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged.

Scope and exclusions reviewed from bundle/README.md; goal IDs: templite-render.
