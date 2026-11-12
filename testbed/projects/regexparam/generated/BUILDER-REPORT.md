# Builder report

Implemented the ESM `parse` and `inject` exports without dependencies or a build step. Route segments are compiled in encounter order; regular expressions pass through unchanged. Injection substitutes values without URL encoding.

## Assumptions and ambiguities

- Named optional segments use `:name?`, and optional wildcards use `*?`. A suffix follows the parameter or its optional marker, as in `:name.mp4` or `:name?.mp4`. When an optional parameter is missing, its entire segment including suffix disappears.
- Required wildcards use `(.*)` and may capture an empty string after their slash. The specification requires multi-segment capture but does not state whether that capture may be empty.
- The supported grammar treats parameter and wildcard tokens as whole segments, apart from named parameter suffixes. Arbitrary regex metacharacters in static routes, repeated empty segments, falsey values, URL encoding, and the full path-to-regexp grammar are outside the stated scope.
- Missing required named values retain their marker and suffix; missing wildcard values remove their segment. No values object is accessed for a static route.

## Validation

`npm test` passed all five Node test cases. They cover static and root matching, case and slash handling, loose boundaries, ordered named captures, optional parameters, suffix rejection, wildcard capture, RegExp identity, injection, and missing-value errors. No external network or runtime dependencies are used.
