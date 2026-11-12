# Scope inventory: clsx

Included and mapped to clsx-core:

- strings: Join strings in order (clsx-C01).
- falsy: Discard falsy and boolean terms (clsx-C02).
- numbers: Retain nonzero numbers (clsx-C03).
- nested: Recursively flatten mixed arrays (clsx-C04).
- objects: Truthy keys retained (clsx-C05).
- empty: No arguments or empty containers (clsx-C06).
- duplicates: Preserve repeated classes (clsx-C07).
- whitespace: Preserve embedded whitespace (clsx-C08).
- mutation: Do not mutate nested input (clsx-C09).
- exports: Default and named are same function (clsx-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: lite mode, browser/UMD/CommonJS builds, TypeScript declarations, performance/size promises, cyclic inputs, symbols and exotic objects.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
