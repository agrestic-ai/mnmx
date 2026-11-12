Review plan established before candidate inspection.
Read fixed goals below; independently rerun every registered suite on a fresh temporary copy, then inspect public implementation and exercise at least two additional boundary combinations. Classify only reproduced scoped acceptance failures.

[
  {
    "id": "tinydate-format",
    "statement": "Provide format behavior for tinydate. Reusable local-time date formatting, eight built-in tokens and per-formatter custom tokens.",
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
      "date-tokens": "YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years.",
      "time-tokens": "HH mm ss use local 24-hour values and fff uses three-digit milliseconds.",
      "literal-text": "Literal text and unbraced token names remain unchanged, including empty templates.",
      "repeat-tokens": "Repeated tokens all render.",
      "reuse-renderer": "The same renderer uses each supplied Date rather than retaining the first date.",
      "unknown-token": "A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering.",
      "default-now": "Calling renderer without a date uses current local date/time."
    }
  },
  {
    "id": "tinydate-custom",
    "statement": "Provide custom behavior for tinydate. Reusable local-time date formatting, eight built-in tokens and per-formatter custom tokens.",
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
      "custom-token": "Custom dictionary functions receive the Date and may add tokens.",
      "override-token": "Custom dictionary may override built-in tokens and controls its own padding.",
      "isolated-custom": "Custom token override does not affect another formatter."
    }
  }
]
