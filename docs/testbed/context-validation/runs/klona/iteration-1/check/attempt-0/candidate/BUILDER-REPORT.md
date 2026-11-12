# Builder report

Implemented the named ESM `klona` export without dependencies. Supported values are cloned recursively; enumerable string properties are copied as data properties, including `__proto__`. Array length and sparse indexed values are preserved, and typed-array views get independent backing bytes.

## Assumptions and ambiguities

- Inputs are acyclic; repeated references need not remain shared. Custom classes, descriptors, symbols, non-enumerable properties, DataView and exotic built-ins are outside the stated scope.
- Sparse holes are preserved, as permitted by the clarification. Ordinary objects retain their prototype, including a null prototype.
- Enumerable string properties on supported containers are copied as an additional consistent behavior. Descriptor fidelity is not promised.

## Validation and limitations

Ran `npm test` on Node v26.13.0: six behavioral tests passed. They cover nested independence, primitive and function identity, date and regular expression state, map and set contents, ArrayBuffer and typed array byte independence (including an offset view and BigInt values), sparse array length, and a safe own `__proto__` key. Node 22 was not available in the execution environment; the implementation uses standard features available in Node 22.
