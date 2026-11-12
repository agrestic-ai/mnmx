# Feature inventory

Included: Basic static routes, named and optional parameters, suffixes, wildcards, loose matching, RegExp passthrough and route injection.

Excluded: Full path-to-regexp grammar, escaping arbitrary regex metacharacters in static routes, URL encoding/decoding, repeated/trailing empty path segments, numeric/falsey injection values, named capture group interpretation and distribution builds.

- parse: static-route, root-route, named-parameters, optional-parameter, suffix-parameter, wildcards, loose-boundary, regexp-pass-through
- inject: inject-values, inject-missing, inject-no-values

Each included acceptance entry maps to a stable semantic case in acceptance-cases.json. Baseline results are executed observations; no claim about a reconstruction or exhaustive upstream compatibility is made.
