# Feature inventory

Included: Reusable local-time date formatting, eight built-in tokens and per-formatter custom tokens.

Excluded: Internationalization/timezone conversion, parsing dates, escaping braces, invalid Date objects, non-Date inputs, years outside 1000–9999, performance and legacy distribution variants.

- format: date-tokens, time-tokens, literal-text, repeat-tokens, reuse-renderer, unknown-token, default-now
- custom: custom-token, override-token, isolated-custom

Each included acceptance entry maps to a stable semantic case in acceptance-cases.json. Baseline results are executed observations; no claim about a reconstruction or exhaustive upstream compatibility is made.
