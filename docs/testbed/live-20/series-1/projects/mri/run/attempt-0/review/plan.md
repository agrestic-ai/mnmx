Review plan established before candidate inspection.
Read fixed goals below; independently rerun every registered suite on a fresh temporary copy, then inspect public implementation and exercise at least two additional boundary combinations. Classify only reproduced scoped acceptance failures.

[
  {
    "id": "mri-parse",
    "statement": "Provide parse behavior for mri. Parse ordinary string argv, long flags, short groups, repeated flags, coercion, aliases, defaults, terminator and strict unknown callback.",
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
      "empty": "No arguments returns {_:[]}.",
      "long-values": "Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text.",
      "short-groups": "In -abc followed by text, a and b are true and c gets the text.",
      "negation": "--no-cache sets cache false; an unvalued flag becomes true.",
      "repetition": "Repeated values accumulate into an ordered array.",
      "terminator": "-- stops option parsing and retains subsequent tokens literally in _."
    }
  },
  {
    "id": "mri-options",
    "statement": "Provide options behavior for mri. Parse ordinary string argv, long flags, short groups, repeated flags, coercion, aliases, defaults, terminator and strict unknown callback.",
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
      "string-values": "String declarations preserve numeric text and produce empty string for a valueless flag.",
      "boolean-values": "Boolean declarations parse literal false/true and put other consumed text back into positionals.",
      "aliases": "Alias values mirror their canonical key; declared string type applies through an alias.",
      "defaults": "Defaults fill absent flags and string/boolean defaults establish parsing types.",
      "unknown-stop": "With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops."
    }
  }
]
