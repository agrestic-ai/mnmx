# TOML subset parser and formatter

Implement standalone Node ESM index.mjs named exports parse(text) and stringify(plainObject), synchronous and dependency-free. This is an explicitly scoped TOML-inspired subset, not smol-toml compatibility. README defines grammar and failure semantics.

**scalars**: Parse assignments with bare keys [A-Za-z0-9_-]+, booleans, signed decimal safe integers, decimal/exponent finite floats and single-line double/basic or single/literal quoted strings. Ignore blank lines, whitespace and # comments outside strings.

**escape**: Basic strings decode \b \t \n \f \r \" \\ and \uXXXX/\UXXXXXXXX valid Unicode scalars; literal strings do not decode escapes.

**paths**: Quoted keys and dotted key paths, and [table.path] headers build nested objects. Whitespace around path dots allowed; quoted dots stay literal.

**arrays**: Parse recursively nested arrays, mixed supported types, multiline arrays with comments and optional trailing comma.

**inline**: Parse inline tables {key=value,...} including dotted keys and nested arrays/tables; no trailing comma or newline inside inline table.

**conflicts**: Duplicate assignments, repeated explicit table headers and scalar/table path collisions throw SyntaxError with positive integer line and column properties.

**errors**: Malformed tokens, invalid escapes, unterminated strings/arrays, trailing junk, leading-zero integers, unsafe integers and unsupported constructs throw SyntaxError with positive integer line and column.

**roundtrip**: stringify emits valid subset text; parse(stringify(value)) preserves nested object/array/string/boolean/finite safe-number values including empty containers and keys requiring quotes. Does not mutate input.

**format**: stringify is deterministic for identical insertion order and idempotent under stringify(parse(stringify(value))). Output layout/order otherwise free.

**reject**: stringify rejects null, undefined, bigint, nonfinite/unsafe integer numbers, functions, symbols, dates, cycles and non-object root with TypeError. parse rejects nonstring input with TypeError. Dangerous path segments __proto__, constructor, prototype are rejected by parse/stringify.

A document is zero or more assignments or table headers separated by LF or CRLF. Assignments are key-path = value, with optional comment through end-of-line. Bare keys may start with digits. Quoted keys use the same basic/literal string rules. Empty quoted key is valid. Tables change the current assignment prefix; dotted assignments are relative to it. Implicit tables may later receive one explicit header. Own properties only, without prototype pollution. Returned object prototypes are unspecified. Key comparison is case-sensitive. String characters must exclude unescaped control characters U+0000..001F and U+007F; Unicode scalar escapes exclude surrogate and >10FFFF. Ordinary Unicode characters are allowed. Integers match [+-]?(0|[1-9][0-9]*). Floats require decimal digits on both sides of dot and/or an exponent e/E with optional sign and digits; leading zero rule applies. Numeric underscores and hex/octal/binary are excluded. Negative zero may normalize to0. Arrays allow newlines/comments; inline tables must fit one physical line. Comments and whitespace are not retained. Parsing errors must not return partial data. Error coordinates are 1-based at any offending token or EOF (precise wording/position is free). Unsupported dates, multiline strings, arrays-of-tables, special inf/nan and numeric bases must be rejected. Duplicate table headers conflict even if empty. Extending implicit tables with dotted paths is allowed. stringify requires a plain-object root (Object.prototype or null prototype); arrays are valid only as nested values. stringify may use inline containers or table headers; preserve all enumerable own string keys of plain objects, including empty objects, and reject unsupported values anywhere. Shared noncyclic references are allowed. Arrays cannot contain holes. Dangerous keys are rejected even if quoted. No BigInt mode, date types, options, comments preservation, schema validation, or full TOML conformance.

The goals.json array has stable goal id/acceptance keys; other fields are metadata. Deliver index.mjs with any local support files.
