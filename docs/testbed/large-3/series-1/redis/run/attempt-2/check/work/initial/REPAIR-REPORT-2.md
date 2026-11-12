# Repair 2

LRANGE now rejects noncanonical or out-of-range signed 64-bit index arguments, including leading zeroes, negative zero, and values beyond the signed 64-bit limits. Both arguments are validated before key lookup. Range normalization and clipping use BigInt, preserving valid negative offsets and the full signed 64-bit endpoints without floating-point rounding.

Validation: `/Users/kyle/.nvm/versions/node/v26.13.0/bin/node regression-test.mjs` passed with local loopback TCP access. The regression covers both index positions, invalid forms, the signed boundaries, clipping, negative offsets, empty ranges, and the prior WATCH/UNWATCH transaction scenarios.
