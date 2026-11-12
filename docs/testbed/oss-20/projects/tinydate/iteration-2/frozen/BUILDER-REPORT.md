# Builder report

Implemented the public ESM API described in the supplied bundle without runtime dependencies.

## Assumptions and ambiguities

Token replacement recognizes nonempty brace-delimited names; built-ins use local Date getters. Inputs and extensions explicitly excluded in the bundle are outside the supported scope.

## Validation

Run `npm test` in this directory. The Node test runner passed the included behavioral test on 2026-11-10.

## Limitations

The test suite covers representative scoped behavior and is not exhaustive. No compatibility outside the stated scope is claimed.
