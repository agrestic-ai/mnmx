# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- mri-C01 → mri-parse: No arguments returns {_:[]}.
- mri-C02 → mri-parse: Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text.
- mri-C03 → mri-parse: In -abc followed by text, a and b are true and c gets the text.
- mri-C04 → mri-parse: --no-cache sets cache false; an unvalued flag becomes true.
- mri-C05 → mri-parse: Repeated values accumulate into an ordered array.
- mri-C06 → mri-parse: -- stops option parsing and retains subsequent tokens literally in _.
- mri-C07 → mri-options: String declarations preserve numeric text and produce empty string for a valueless flag.
- mri-C08 → mri-options: Boolean declarations parse literal false/true and put other consumed text back into positionals.
- mri-C09 → mri-options: Alias values mirror their canonical key; declared string type applies through an alias.
- mri-C10 → mri-options: Defaults fill absent flags and string/boolean defaults establish parsing types.
- mri-C11 → mri-options: With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops.

Scope and exclusions reviewed from bundle/README.md; goal IDs: mri-parse, mri-options.
