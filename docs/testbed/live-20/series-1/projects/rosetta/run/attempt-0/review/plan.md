Review plan established before candidate inspection.
Read fixed goals below; independently rerun every registered suite on a fresh temporary copy, then inspect public implementation and exercise at least two additional boundary combinations. Classify only reproduced scoped acceptance failures.

[
  {
    "id": "rosetta-state",
    "statement": "Provide state behavior for rosetta. Default production translation API: locale state, shallow table merging, dot/array key lookup, template interpolation, translation callbacks, missing values and live table access.",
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
      "initial-locale": "New instance has empty locale; locale truthy argument sets it and falsey arguments query it.",
      "merge-table": "set returns undefined, creates languages and shallowly merges or overrides top-level keys.",
      "live-table": "table returns undefined for missing language and live dictionary reference for existing language.",
      "instance-isolation": "Instances created without shared dictionaries maintain separate locale and translation state."
    }
  },
  {
    "id": "rosetta-translate",
    "statement": "Provide translate behavior for rosetta. Default production translation API: locale state, shallow table merging, dot/array key lookup, template interpolation, translation callbacks, missing values and live table access.",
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
      "basic-translation": "Translation uses selected locale and interpolates provided template data.",
      "locale-override": "Explicit translation locale overrides selection for one call without changing selected locale.",
      "nested-paths": "Translation key supports dotted string and array path including numeric array indices.",
      "template-paths": "Template supports trimmed nested data paths; unresolved/null placeholders become empty strings; zero/false retain text.",
      "callback": "Function translation receives params by identity and its return value is returned.",
      "missing-translation": "Missing locale, missing key, or translation before locale selection quietly returns empty string.",
      "raw-values": "Non-string non-function translation values such as 0, false, null and objects pass through unchanged."
    }
  }
]
