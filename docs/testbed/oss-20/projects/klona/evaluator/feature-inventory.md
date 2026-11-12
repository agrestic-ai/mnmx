# Scope inventory: klona

Included and mapped to klona-core:

- nested: Deep clone mixed object arrays (klona-C01).
- primitives: Pass through primitive values (klona-C02).
- functions: Functions retain identity (klona-C03).
- date: Copy timestamp (klona-C04).
- regexp: Copy expression flags and lastIndex (klona-C05).
- map: Deep clone keys and values (klona-C06).
- set: Deep clone set elements (klona-C07).
- typed-array: Copy typed array bytes independently (klona-C08).
- array-buffer: Copy backing buffer (klona-C09).
- proto-key: Copy unsafe-looking own key safely (klona-C10).

Additional statement-level behavior is required even where one case samples several values. Excluded: json/lite/full variants, cycles/shared-reference graph preservation, custom classes, property descriptors/symbol/non-enumerable properties, DataView offsets, exotic built-ins, packaging/types/performance.

This bootstrap captures a practical core, not total upstream compatibility. Upstream tests were inspected; they are not copied into or invoked by this independent suite.
