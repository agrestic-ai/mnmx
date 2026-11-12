# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- obj-str-C01 → obj-str-classes: Truthy object entries select their keys separated by single spaces.
- obj-str-C02 → obj-str-classes: False, zero, negative zero, empty string, null, undefined and NaN entries are excluded.
- obj-str-C03 → obj-str-classes: Objects, arrays and functions are truthy; only their entry names appear.
- obj-str-C04 → obj-str-classes: Falsey entries do not introduce leading, trailing or duplicate separator spaces.
- obj-str-C05 → obj-str-classes: Empty object, null, undefined and booleans return empty string.
- obj-str-C06 → obj-str-classes: Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace.
- obj-str-C07 → obj-str-classes: Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys.
- obj-str-C08 → obj-str-classes: Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored.
- obj-str-C09 → obj-str-classes: Serialization leaves input unchanged and repeated calls reflect current truthiness.

Scope and exclusions reviewed from bundle/README.md; goal IDs: obj-str-classes.
