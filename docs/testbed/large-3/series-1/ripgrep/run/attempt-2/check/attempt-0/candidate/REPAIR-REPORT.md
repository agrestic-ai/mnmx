# Repair report

Implemented Unicode-aware word and decimal character classes and word boundaries, including combining marks. Context output now separates groups across files and retains surrounding lines with only-matching output. Local ignore rules distinguish directory-only patterns from files and anchor leading-slash patterns to the directory containing the rule.

Validation: `node self-test.mjs`, `node repair-test.mjs`, and the supplied visible suite passed. The repair regression covers all five findings, including nested ignored paths.
