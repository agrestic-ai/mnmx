# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- tinydate-C01 → tinydate-format: YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years.
- tinydate-C02 → tinydate-format: HH mm ss use local 24-hour values and fff uses three-digit milliseconds.
- tinydate-C03 → tinydate-format: Literal text and unbraced token names remain unchanged, including empty templates.
- tinydate-C04 → tinydate-format: Repeated tokens all render.
- tinydate-C05 → tinydate-format: The same renderer uses each supplied Date rather than retaining the first date.
- tinydate-C06 → tinydate-custom: Custom dictionary functions receive the Date and may add tokens.
- tinydate-C07 → tinydate-custom: Custom dictionary may override built-in tokens and controls its own padding.
- tinydate-C08 → tinydate-custom: Custom token override does not affect another formatter.
- tinydate-C09 → tinydate-format: A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering.
- tinydate-C10 → tinydate-format: Calling renderer without a date uses current local date/time.

Scope and exclusions reviewed from bundle/README.md; goal IDs: tinydate-format, tinydate-custom.
