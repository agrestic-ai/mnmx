Review plan established before candidate inspection.
Read fixed goals below; independently rerun every registered suite on a fresh temporary copy, then inspect public implementation and exercise at least two additional boundary combinations. Classify only reproduced scoped acceptance failures.

[
  {
    "id": "qss-encode",
    "statement": "Provide encode behavior for qss. Serialize flat query values and arrays, optional literal prefix; parse simple unescaped keys and URI encoded values with scalar coercion and repeated keys.",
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
      "scalar-values": "Encode flat string, number and boolean values in enumeration order.",
      "escaped-values": "URI encode keys and values including spaces, ampersands and Unicode.",
      "array-values": "Arrays produce repeated key/value pairs; empty arrays produce no pairs.",
      "undefined-values": "Undefined scalar values are omitted; null serializes as null text.",
      "literal-prefix": "Prefix is prepended literally with no automatic separator; empty input preserves prefix."
    }
  },
  {
    "id": "qss-decode",
    "statement": "Provide decode behavior for qss. Serialize flat query values and arrays, optional literal prefix; parse simple unescaped keys and URI encoded values with scalar coercion and repeated keys.",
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
      "typed-values": "Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers.",
      "repeated-keys": "Repeated keys accumulate decoded values in encounter order.",
      "empty-values": "Bare keys and empty assignments decode to empty string; empty query produces {}.",
      "uri-values": "Percent-encoded values decode to text; plus remains a literal plus.",
      "bad-escape": "Malformed percent encoding throws URIError."
    }
  }
]
