# Builder report

Implemented the public ESM API described in the supplied bundle without runtime dependencies.

## Assumptions and ambiguities

Numeric coercion uses finite JavaScript numeric conversion; keys are left encoded during decoding as specified. Inputs and extensions explicitly excluded in the bundle are outside the supported scope.

## Validation

Run `npm test` in this directory. The Node test runner passed the included behavioral test on 2026-11-10.

## Limitations

The test suite covers representative scoped behavior and is not exhaustive. No compatibility outside the stated scope is claimed.
