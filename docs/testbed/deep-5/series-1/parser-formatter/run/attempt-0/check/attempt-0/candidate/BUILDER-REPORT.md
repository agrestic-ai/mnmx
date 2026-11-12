Implemented the scoped parser and deterministic formatter using inline values. Implicit tables are tracked separately from inline objects; references may be shared unless cyclic.

Validation: a Node self-test covered nested round trips, stable formatting, multiline arrays and comments, escapes, duplicate keys and tables, malformed numbers, trailing commas, and unsupported numbers. All passed. No external test feedback was supplied.
