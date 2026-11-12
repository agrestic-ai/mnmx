# Independent iteration-2 evaluation plan

Written from the frozen input bundle and acceptance cases before opening candidate source or reports.

Run the unchanged stable evaluator against the frozen reconstruction, repeat the exact iteration-1 independent extra probes with the same IDs, and rerun both against the original snapshot through its adapter. Preserve raw logs, probe code, baseline arrays and same-ID movement. Classify every nonpass against the scoped goals; source review is separate qualitative evidence. Do not edit frozen inputs, probes, implementation, or excluded scope.

- regexparam-C01 → regexparam-parse: Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash.
- regexparam-C02 → regexparam-parse: Root route accepts / and empty path.
- regexparam-C03 → regexparam-parse: Named parameters capture one nonempty segment each and keys preserve encounter order.
- regexparam-C04 → regexparam-parse: Optional trailing named segment may be absent or present.
- regexparam-C05 → regexparam-parse: A parameter with .mp4 suffix captures its stem and rejects other suffixes.
- regexparam-C06 → regexparam-parse: Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash.
- regexparam-C07 → regexparam-parse: Loose matching permits following path segments but does not match partial segment prefixes.
- regexparam-C08 → regexparam-parse: RegExp input is returned by identity and keys is false; loose has no effect.
- regexparam-C09 → regexparam-inject: Injection substitutes named and wildcard values, retaining suffixes and trailing slash.
- regexparam-C10 → regexparam-inject: Absent required value retains the :name marker; absent optional and wildcard segments disappear.
- regexparam-C11 → regexparam-inject: Injecting a parameterized route without values throws TypeError.

Scope and exclusions reviewed from bundle/README.md; goal IDs: regexparam-parse, regexparam-inject.
