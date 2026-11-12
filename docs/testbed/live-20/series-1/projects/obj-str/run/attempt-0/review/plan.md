Review plan established before candidate inspection.
Read fixed goals below; independently rerun every registered suite on a fresh temporary copy, then inspect public implementation and exercise at least two additional boundary combinations. Classify only reproduced scoped acceptance failures.

[
  {
    "id": "obj-str-classes",
    "statement": "Convert enumerable object keys with JavaScript truthy values to a space-delimited class-name string. Include inherited enumerable string keys, preserving JavaScript enumeration order.",
    "owner": "op:kyle",
    "nextReview": {
      "on": "replay-evaluated"
    },
    "hold": {
      "max": 0
    },
    "measure": {
      "demonstrated": true
    },
    "acceptance": {
      "include-truthy": "Truthy object entries select their keys separated by single spaces.",
      "exclude-falsey": "False, zero, negative zero, empty string, null, undefined and NaN entries are excluded.",
      "truthy-objects": "Objects, arrays and functions are truthy; only their entry names appear.",
      "mixed-spacing": "Falsey entries do not introduce leading, trailing or duplicate separator spaces.",
      "empty-null": "Empty object, null, undefined and booleans return empty string.",
      "literal-keys": "Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace.",
      "enumeration-order": "Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys.",
      "inherited-enumerable": "Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored.",
      "unchanged-input": "Serialization leaves input unchanged and repeated calls reflect current truthiness."
    }
  }
]
