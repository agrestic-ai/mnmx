# Builder report

## Implementation

This is a Node.js ESM package exposing synchronous named `encode` and `decode` functions from `index.js`. Encoding walks own enumerable string keys in JavaScript property order, URI-encodes each key and value, repeats array values, omits undefined items, and concatenates the literal prefix directly. Decoding splits on `&`, treats keys literally, URI-decodes only values, preserves `+`, coerces booleans and finite decimal numeric text, and gathers repeated keys in order.

## Assumptions and ambiguities

- “Finite numeric text” is implemented as signed decimal integer/fraction syntax with optional exponent. Hexadecimal, Infinity, NaN, and whitespace-padded text remain strings. The contract explicitly calls out zero and decimal but does not define the complete numeric grammar.
- Undefined array elements are omitted, following undefined scalar omission and ordinary query serialization expectations.
- Inputs outside the documented cases are unspecified. The implementation does not add validation for non-object encode inputs.
- The README excludes empty `&` segments, raw `=` in values, prototype-like keys, nested structures, and leading `?` normalization. These are not treated as supported syntax.

## Validation

`npm test` runs nine Node built-in test cases covering scalar order/conversion, URI encoding, arrays, undefined/null, literal prefixes, scalar decoding, repeated keys, empty values, literal keys, plus preservation, and malformed escapes.

## Limitations

No source-equivalence, browser distribution, nested query support, key decoding, plus-as-space behavior, or leading-question-mark handling is claimed. Runtime dependencies are not required.
