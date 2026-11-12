Review plan established before candidate inspection.
Read fixed goals below; independently rerun every registered suite on a fresh temporary copy, then inspect public implementation and exercise at least two additional boundary combinations. Classify only reproduced scoped acceptance failures.

[
  {
    "id": "templite-render",
    "statement": "Interpolate double-brace single-line placeholders with trimmed dot paths, array indices, string coercion and empty missing/null values.",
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
      "object-placeholder": "Simple object placeholder interpolation preserves surrounding literal text.",
      "array-placeholder": "Array indices can supply placeholder values.",
      "nested-path": "Dot paths traverse nested objects and arrays.",
      "trimmed-path": "Whitespace surrounding path text is ignored.",
      "missing-null": "Unresolved paths and null/undefined values produce empty text.",
      "falsey-values": "Resolved zero and false interpolate as their string values.",
      "repeat-placeholder": "Every repeated placeholder is replaced.",
      "literal-multiline": "Literal newlines and unmatched single braces are preserved.",
      "no-html-escape": "Interpolation performs ordinary string conversion without HTML escaping.",
      "immutable-input": "Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged."
    }
  }
]
