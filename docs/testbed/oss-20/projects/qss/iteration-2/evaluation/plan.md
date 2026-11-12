# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- qss-C01 → qss-encode: Encode flat string, number and boolean values in enumeration order.
- qss-C02 → qss-encode: URI encode keys and values including spaces, ampersands and Unicode.
- qss-C03 → qss-encode: Arrays produce repeated key/value pairs; empty arrays produce no pairs.
- qss-C04 → qss-encode: Undefined scalar values are omitted; null serializes as null text.
- qss-C05 → qss-encode: Prefix is prepended literally with no automatic separator; empty input preserves prefix.
- qss-C06 → qss-decode: Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers.
- qss-C07 → qss-decode: Repeated keys accumulate decoded values in encounter order.
- qss-C08 → qss-decode: Bare keys and empty assignments decode to empty string; empty query produces {}.
- qss-C09 → qss-decode: Percent-encoded values decode to text; plus remains a literal plus.
- qss-C10 → qss-decode: Malformed percent encoding throws URIError.

Scope and exclusions reviewed from bundle/README.md; goal IDs: qss-encode, qss-decode.
