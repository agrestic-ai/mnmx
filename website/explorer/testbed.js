window.mnmxTestbed = [
 {
  "projectGoal": "clsx.context.charter",
  "key": "testbed/clsx",
  "name": "clsx",
  "summary": "Build a CSS class list from strings, arrays, and conditions. For example, a button can always have the button class and gain the active class when selected.",
  "goals": [
   {
    "id": "clsx.context.charter",
    "statement": "Deliver the documented clsx compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "clsx.context.compatibility",
     "clsx.context.clarity"
    ]
   },
   {
    "id": "clsx.context.compatibility",
    "statement": "Preserve every stated clsx public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "clsx.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "clsx.context.focus",
    "statement": "Make conditional class composition predictable for nested arrays and truthy object keys.",
    "serves": [
     "clsx.context.compatibility"
    ]
   },
   {
    "id": "clsx.context.implementation",
    "statement": "Implement and validate the complete clsx slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "clsx.context.charter"
    ],
    "parent": "clsx.context.charter"
   },
   {
    "id": "clsx-core",
    "statement": "Construct class strings recursively from strings, nonzero numbers, nested arrays and enumerable string object keys with truthy values. Preserve traversal order and duplicates; separate retained terms by one added space; preserve whitespace inside strings. Discard falsy values and standalone booleans/functions. Do not mutate inputs.",
    "acceptance": {
     "strings": "Join strings in order: alpha beta.",
     "falsy": "Discard falsy and boolean terms: empty string.",
     "numbers": "Retain nonzero numbers: 2 -3.",
     "nested": "Recursively flatten mixed arrays: a b c.",
     "objects": "Truthy keys retained: a c.",
     "empty": "No arguments or empty containers: empty string.",
     "duplicates": "Preserve repeated classes: a a.",
     "whitespace": "Preserve embedded whitespace:  a  b .",
     "mutation": "Do not mutate nested input: input unchanged.",
     "exports": "Default and named are same function: identity."
    },
    "serves": [
     "clsx.context.compatibility"
    ],
    "parent": "clsx.context.implementation"
   }
  ],
  "registered": 18,
  "evaluations": [
   {
    "id": "clsx-C01",
    "goalId": "clsx-core",
    "entryId": "strings",
    "description": "Join strings in order"
   },
   {
    "id": "clsx-C02",
    "goalId": "clsx-core",
    "entryId": "falsy",
    "description": "Discard falsy and boolean terms"
   },
   {
    "id": "clsx-C03",
    "goalId": "clsx-core",
    "entryId": "numbers",
    "description": "Retain nonzero numbers"
   },
   {
    "id": "clsx-C04",
    "goalId": "clsx-core",
    "entryId": "nested",
    "description": "Recursively flatten mixed arrays"
   },
   {
    "id": "clsx-C05",
    "goalId": "clsx-core",
    "entryId": "objects",
    "description": "Truthy keys retained"
   },
   {
    "id": "clsx-C06",
    "goalId": "clsx-core",
    "entryId": "empty",
    "description": "No arguments or empty containers"
   },
   {
    "id": "clsx-C07",
    "goalId": "clsx-core",
    "entryId": "duplicates",
    "description": "Preserve repeated classes"
   },
   {
    "id": "clsx-C08",
    "goalId": "clsx-core",
    "entryId": "whitespace",
    "description": "Preserve embedded whitespace"
   },
   {
    "id": "clsx-C09",
    "goalId": "clsx-core",
    "entryId": "mutation",
    "description": "Do not mutate nested input"
   },
   {
    "id": "clsx-C10",
    "goalId": "clsx-core",
    "entryId": "exports",
    "description": "Default and named are same function"
   },
   {
    "id": "clsx-B-frozen-sparse",
    "goalId": "clsx-core",
    "entryId": "mutation",
    "description": "Sparse nested arrays and frozen objects compose without mutation."
   },
   {
    "id": "clsx-B-literal-whitespace",
    "goalId": "clsx-core",
    "entryId": "whitespace",
    "description": "Whitespace-only terms and whitespace in object keys are preserved."
   },
   {
    "id": "clsx-B-truthy-values",
    "goalId": "clsx-core",
    "entryId": "objects",
    "description": "Standalone functions and booleans are discarded, but truthy object values select keys."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 18,
   "total": 18,
   "recordedAt": "2026-11-12T15:11:00.296Z"
  }
 },
 {
  "projectGoal": "dequal.context.charter",
  "key": "testbed/dequal",
  "name": "dequal",
  "summary": "Compare two JavaScript values by their contents, even when nested objects or collections were created separately.",
  "goals": [
   {
    "id": "dequal.context.charter",
    "statement": "Deliver the documented dequal compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "dequal.context.compatibility",
     "dequal.context.clarity"
    ]
   },
   {
    "id": "dequal.context.compatibility",
    "statement": "Preserve every stated dequal public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "dequal.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "dequal.context.focus",
    "statement": "Preserve the documented equality semantics across supported value types, identity and nested structures.",
    "serves": [
     "dequal.context.compatibility"
    ]
   },
   {
    "id": "dequal.context.implementation",
    "statement": "Implement and validate the complete dequal slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "dequal.context.charter"
    ],
    "parent": "dequal.context.charter"
   },
   {
    "id": "dequal-core",
    "statement": "Compare acyclic supported values recursively without mutation. Scalars use strict equality plus NaN equals NaN (0 equals -0); functions compare identity. Plain objects compare own enumerable string keys independent of insertion order, distinguishing absent and undefined keys. Arrays compare length and order. Dates compare timestamp; regexps compare source/flags. Sets and Maps compare contents without insertion-order sensitivity using deep value equality including object keys. Compare same-type ArrayBuffers, Uint8Array and full-buffer DataViews by byte content. Different supported container types are unequal.",
    "acceptance": {
     "scalars": "Strict scalars plus NaN and signed zero: true/false.",
     "objects": "Key order irrelevant: true.",
     "missing": "Missing differs from undefined: false.",
     "arrays": "Array order and length matter: false.",
     "dates": "Timestamp equality: true/false.",
     "regexp": "Compare source and flags: true/false.",
     "sets": "Deep unordered set values: true/false.",
     "maps": "Deep unordered map keys and values: true/false.",
     "binary": "Binary content differs: true/false.",
     "identity-types": "Function identity and type boundaries: true/false."
    },
    "serves": [
     "dequal.context.compatibility"
    ],
    "parent": "dequal.context.implementation"
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "dequal-C01",
    "goalId": "dequal-core",
    "entryId": "scalars",
    "description": "Strict scalars plus NaN and signed zero"
   },
   {
    "id": "dequal-C02",
    "goalId": "dequal-core",
    "entryId": "objects",
    "description": "Key order irrelevant"
   },
   {
    "id": "dequal-C03",
    "goalId": "dequal-core",
    "entryId": "missing",
    "description": "Missing differs from undefined"
   },
   {
    "id": "dequal-C04",
    "goalId": "dequal-core",
    "entryId": "arrays",
    "description": "Array order and length matter"
   },
   {
    "id": "dequal-C05",
    "goalId": "dequal-core",
    "entryId": "dates",
    "description": "Timestamp equality"
   },
   {
    "id": "dequal-C06",
    "goalId": "dequal-core",
    "entryId": "regexp",
    "description": "Compare source and flags"
   },
   {
    "id": "dequal-C07",
    "goalId": "dequal-core",
    "entryId": "sets",
    "description": "Deep unordered set values"
   },
   {
    "id": "dequal-C08",
    "goalId": "dequal-core",
    "entryId": "maps",
    "description": "Deep unordered map keys and values"
   },
   {
    "id": "dequal-C09",
    "goalId": "dequal-core",
    "entryId": "binary",
    "description": "Binary content differs"
   },
   {
    "id": "dequal-C10",
    "goalId": "dequal-core",
    "entryId": "identity-types",
    "description": "Function identity and type boundaries"
   },
   {
    "id": "dequal-B-map-missing-undefined",
    "goalId": "dequal-core",
    "entryId": "maps",
    "description": "Different primitive Map keys remain unequal when both entries hold undefined."
   },
   {
    "id": "dequal-B-plain-constructor-key",
    "goalId": "dequal-core",
    "entryId": "objects",
    "description": "An ordinary object can have an own constructor data key and other enumerable keys."
   },
   {
    "id": "dequal-B-binary-differences",
    "goalId": "dequal-core",
    "entryId": "binary",
    "description": "Full-buffer DataViews differ by byte or length, and ArrayBuffers compare by content."
   },
   {
    "id": "dequal-B-deep-set-differences",
    "goalId": "dequal-core",
    "entryId": "sets",
    "description": "Set comparison rejects different sizes and unequal nested values."
   },
   {
    "id": "dequal-B-regex-source-and-state",
    "goalId": "dequal-core",
    "entryId": "regexp",
    "description": "RegExp comparison uses source and flags and leaves lastIndex unchanged."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 21,
   "total": 21,
   "recordedAt": "2026-11-12T15:11:00.741Z"
  }
 },
 {
  "projectGoal": "dlv.context.charter",
  "key": "testbed/dlv",
  "name": "dlv",
  "summary": "Look up a value inside a nested object by path. A caller can supply a default for a missing value.",
  "goals": [
   {
    "id": "dlv.context.charter",
    "statement": "Deliver the documented dlv compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "dlv.context.compatibility",
     "dlv.context.clarity"
    ]
   },
   {
    "id": "dlv.context.compatibility",
    "statement": "Preserve every stated dlv public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "dlv.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "dlv.context.focus",
    "statement": "Make path lookup and fallback behavior predictable without mutating the input.",
    "serves": [
     "dlv.context.compatibility"
    ]
   },
   {
    "id": "dlv.context.implementation",
    "statement": "Implement and validate the complete dlv slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "dlv.context.charter"
    ],
    "parent": "dlv.context.charter"
   },
   {
    "id": "dlv-core",
    "statement": "Read dotted string paths or arrays of string/number segments without mutation. Missing or undefined terminal values return the optional default (undefined if omitted); terminal null, false, zero and empty string remain values. Nullish intermediate/root values safely yield the default. Empty array path returns root. Undefined path throws TypeError (chosen compatibility contract despite README conflict).",
    "acceptance": {
     "nested": "Read dotted nested path: 7.",
     "array-path": "Array segments preserve literal dots: 8.",
     "missing": "Missing path uses default: fallback.",
     "undefined": "Explicit undefined uses default: 9.",
     "falsy": "Defined falsy terminal values survive: original values.",
     "null-root": "Nullish roots and intermediate are safe: default.",
     "reference": "Return nested value by reference: same identity.",
     "empty-path": "Empty array returns root: same root. An empty array path returns the root exactly, including null and undefined, even when a fallback argument is supplied; dlv(undefined, [], \"fallback\") is undefined.",
     "invalid-path": "Undefined path fails: TypeError.",
     "no-default": "Absent default remains undefined: undefined."
    },
    "serves": [
     "dlv.context.compatibility"
    ],
    "parent": "dlv.context.implementation"
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "dlv-C01",
    "goalId": "dlv-core",
    "entryId": "nested",
    "description": "Read dotted nested path"
   },
   {
    "id": "dlv-C02",
    "goalId": "dlv-core",
    "entryId": "array-path",
    "description": "Array segments preserve literal dots"
   },
   {
    "id": "dlv-C03",
    "goalId": "dlv-core",
    "entryId": "missing",
    "description": "Missing path uses default"
   },
   {
    "id": "dlv-C04",
    "goalId": "dlv-core",
    "entryId": "undefined",
    "description": "Explicit undefined uses default"
   },
   {
    "id": "dlv-C05",
    "goalId": "dlv-core",
    "entryId": "falsy",
    "description": "Defined falsy terminal values survive"
   },
   {
    "id": "dlv-C06",
    "goalId": "dlv-core",
    "entryId": "null-root",
    "description": "Nullish roots and intermediate are safe"
   },
   {
    "id": "dlv-C07",
    "goalId": "dlv-core",
    "entryId": "reference",
    "description": "Return nested value by reference"
   },
   {
    "id": "dlv-C08",
    "goalId": "dlv-core",
    "entryId": "empty-path",
    "description": "Empty array returns root"
   },
   {
    "id": "dlv-C09",
    "goalId": "dlv-core",
    "entryId": "invalid-path",
    "description": "Undefined path fails"
   },
   {
    "id": "dlv-C10",
    "goalId": "dlv-core",
    "entryId": "no-default",
    "description": "Absent default remains undefined"
   },
   {
    "id": "dlv-B-empty-string-property",
    "goalId": "dlv-core",
    "entryId": "falsy",
    "description": "A falsy string intermediate still exposes its normal JavaScript length property."
   },
   {
    "id": "dlv-B-default-identity",
    "goalId": "dlv-core",
    "entryId": "missing",
    "description": "Missing branches return the exact provided default object."
   },
   {
    "id": "dlv-B-empty-path-falsy-root",
    "goalId": "dlv-core",
    "entryId": "empty-path",
    "description": "An empty array path returns a defined falsy root unchanged."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:01.204Z"
  }
 },
 {
  "projectGoal": "dset.context.charter",
  "key": "testbed/dset",
  "name": "dset",
  "summary": "Set a value inside a nested JavaScript object by path. Writing to user.settings.theme, for example, creates any missing objects along the way and preserves the user’s other settings.",
  "goals": [
   {
    "id": "dset.context.charter",
    "statement": "Deliver the documented dset compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "dset.context.compatibility",
     "dset.context.clarity"
    ]
   },
   {
    "id": "dset.context.compatibility",
    "statement": "Preserve every stated dset public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "dset.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "dset.context.focus",
    "statement": "Create and update nested paths while preserving unrelated values and the stated path semantics.",
    "serves": [
     "dset.context.compatibility"
    ]
   },
   {
    "id": "dset.context.implementation",
    "statement": "Implement and validate the complete dset slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "dset.context.charter"
    ],
    "parent": "dset.context.charter"
   },
   {
    "id": "dset-core",
    "statement": "Mutate a supplied object along a dotted string or array path. Create objects for ordinary following keys and arrays for nonnegative integer following keys. Reuse existing object/array containers, replace primitive intermediates, overwrite final values without merging, preserve unrelated values. Values retain reference identity. Empty array path is a no-op. Abort traversal when a segment is __proto__, constructor or prototype; never pollute Object.prototype. Prefix containers created before an unsafe segment need not roll back.",
    "acceptance": {
     "nested": "Create object chain: nested 3.",
     "arrays": "Create arrays for integer segments: nested arrays. Nonnegative integer segments are not limited to the safe-integer range: both 2**53 and its canonical decimal string select an array container. Such a large property need not increase array length.",
     "array-path": "Accept array path and numeric segment: array value.",
     "preserve": "Reuse containers and siblings: same identity.",
     "replace": "Replace primitive intermediate: object chain.",
     "overwrite": "Final object replaces rather than merges: new object.",
     "reference": "Assigned reference retained: same identity.",
     "unsafe": "Reject dangerous segments: no pollution or dangerous own keys.",
     "empty-path": "Empty array does nothing: unchanged.",
     "falsy": "Store null undefined and false: present own properties."
    },
    "serves": [
     "dset.context.compatibility"
    ],
    "parent": "dset.context.implementation"
   }
  ],
  "registered": 19,
  "evaluations": [
   {
    "id": "dset-C01",
    "goalId": "dset-core",
    "entryId": "nested",
    "description": "Create object chain"
   },
   {
    "id": "dset-C02",
    "goalId": "dset-core",
    "entryId": "arrays",
    "description": "Create arrays for integer segments"
   },
   {
    "id": "dset-C03",
    "goalId": "dset-core",
    "entryId": "array-path",
    "description": "Accept array path and numeric segment"
   },
   {
    "id": "dset-C04",
    "goalId": "dset-core",
    "entryId": "preserve",
    "description": "Reuse containers and siblings"
   },
   {
    "id": "dset-C05",
    "goalId": "dset-core",
    "entryId": "replace",
    "description": "Replace primitive intermediate"
   },
   {
    "id": "dset-C06",
    "goalId": "dset-core",
    "entryId": "overwrite",
    "description": "Final object replaces rather than merges"
   },
   {
    "id": "dset-C07",
    "goalId": "dset-core",
    "entryId": "reference",
    "description": "Assigned reference retained"
   },
   {
    "id": "dset-C08",
    "goalId": "dset-core",
    "entryId": "unsafe",
    "description": "Reject dangerous segments"
   },
   {
    "id": "dset-C09",
    "goalId": "dset-core",
    "entryId": "empty-path",
    "description": "Empty array does nothing"
   },
   {
    "id": "dset-C10",
    "goalId": "dset-core",
    "entryId": "falsy",
    "description": "Store null undefined and false"
   },
   {
    "id": "dset-B-replace-null",
    "goalId": "dset-core",
    "entryId": "replace",
    "description": "A null intermediate is replaced with an object or array according to the next segment."
   },
   {
    "id": "dset-B-reuse-mismatched-container",
    "goalId": "dset-core",
    "entryId": "preserve",
    "description": "Existing objects and arrays are reused even when the next key would normally create a different container."
   },
   {
    "id": "dset-B-literal-keys-and-holes",
    "goalId": "dset-core",
    "entryId": "array-path",
    "description": "Array paths retain literal dotted property names and create sparse arrays at numeric indices."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 19,
   "total": 19,
   "recordedAt": "2026-11-12T15:11:01.641Z"
  }
 },
 {
  "key": "testbed/durable-queue",
  "name": "durable-queue",
  "summary": "Keep a queue of jobs on disk so work survives a restart. Workers claim jobs by priority and can retry work that fails or whose lease expires.",
  "goals": [
   {
    "id": "durable-queue-core",
    "statement": "# Durable queue\n\nImplement a scoped functional adaptation inspired by better-queue. This is not its API or compatibility target. Use Node.js 22+, built-ins only; export `openQueue` from `index.mjs`. All methods below are synchronous. No automatic worker, timers, network, or dependencies.\n\n`openQueue({file, maxAttempts=3, retryDelay=10, leaseMs=50})` opens a JSON-persisted queue (new when file absent). Each successful mutation must be durably reflected before returning; reopening reconstructs state. A single process/handle owns a file at a time. No filesystem locking or crash-mid-write guarantee is required.\n\n`enqueue({id,payload,priority=0}, now=0)` returns true for a new nonempty string ID, false if ID already exists in any status; duplicate enqueue changes nothing. Payloads/results are JSON values, detached on input and output. New records have status `pending`, attempts 0, availableAt now. Higher priority is claimed first, ties by insertion order. `claim(now)` returns null or `{id,payload,attempt,token}`; attempts increment, status becomes `running`, lease expires at now+leaseMs. Tokens must differ for every claim of the same job, including after reopening. Before selecting, claim recovers every running job whose lease expiry <= now as if failed at now. A recovered job can be immediately selected only when retryDelay is zero. `ack(id,token,result)` returns true only for the current running token; makes it `done`, preserving result. `fail(id,token,now)` returns true only for current running token; attempts >= maxAttempts becomes `dead`, otherwise `pending` availableAt now+retryDelay. Invalid/stale tokens return false and change nothing. No implicit wall clock. ack/fail do not themselves expire leases.\n\n`cancel(id)` returns true only for pending jobs and marks `cancelled`; otherwise false. `inspect(id)` returns null if absent, otherwise `{id,payload,priority,status,attempts,availableAt,result}`; result is null until successful ack. `list()` returns those records in insertion order. `stats()` returns exactly `{pending,running,done,dead,cancelled}` counts. All reads return detached data. `checkpoint()` flushes current state and returns undefined; reopening must retain statuses, ordering, retry deadlines, attempts and current token validity. Tests only use finite nondecreasing integer logical times, valid positive lease/maxAttempts and nonnegative retryDelay, JSON values and valid IDs; malformed files/input and concurrent handles are excluded.\n",
    "acceptance": {
     "priority": "Stable priority and FIFO ordering across multiple claims/acks.",
     "dedup": "Duplicate IDs in pending and terminal states are immutable.",
     "retry": "Retries honor logical deadline and increment attempts.",
     "dead": "Attempt exhaustion produces dead state without future work.",
     "lease": "Lease expiry requeues with delay and invalidates old tokens.",
     "stale": "Token guarded completion cannot change a later running attempt.",
     "cancel": "Cancellation is pending-only and terminal.",
     "restart": "Reopen retains running tokens, finished results and ordering.",
     "isolation": "Input, inspect and list JSON values are detached.",
     "stats": "Counts and missing records reflect mixed lifecycle states."
    }
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "durable-queue-V01",
    "goalId": "durable-queue-core",
    "entryId": "priority",
    "description": "Stable priority and FIFO ordering across multiple claims/acks."
   },
   {
    "id": "durable-queue-V02",
    "goalId": "durable-queue-core",
    "entryId": "dedup",
    "description": "Duplicate IDs in pending and terminal states are immutable."
   },
   {
    "id": "durable-queue-V03",
    "goalId": "durable-queue-core",
    "entryId": "retry",
    "description": "Retries honor logical deadline and increment attempts."
   },
   {
    "id": "durable-queue-V04",
    "goalId": "durable-queue-core",
    "entryId": "dead",
    "description": "Attempt exhaustion produces dead state without future work."
   },
   {
    "id": "durable-queue-V05",
    "goalId": "durable-queue-core",
    "entryId": "lease",
    "description": "Lease expiry requeues with delay and invalidates old tokens."
   },
   {
    "id": "durable-queue-V06",
    "goalId": "durable-queue-core",
    "entryId": "stale",
    "description": "Token guarded completion cannot change a later running attempt."
   },
   {
    "id": "durable-queue-V07",
    "goalId": "durable-queue-core",
    "entryId": "cancel",
    "description": "Cancellation is pending-only and terminal."
   },
   {
    "id": "durable-queue-V08",
    "goalId": "durable-queue-core",
    "entryId": "restart",
    "description": "Reopen retains running tokens, finished results and ordering."
   },
   {
    "id": "durable-queue-V09",
    "goalId": "durable-queue-core",
    "entryId": "isolation",
    "description": "Input, inspect and list JSON values are detached."
   },
   {
    "id": "durable-queue-V10",
    "goalId": "durable-queue-core",
    "entryId": "stats",
    "description": "Counts and missing records reflect mixed lifecycle states."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:02.047Z"
  }
 },
 {
  "projectGoal": "excalidraw.context.charter",
  "key": "testbed/excalidraw",
  "name": "excalidraw",
  "summary": "Draw and edit a diagram in the browser. The testbed covers the single-user workflow, from placing shapes to restoring a saved scene.",
  "goals": [
   {
    "id": "excalidraw.context.charter",
    "statement": "Deliver the documented excalidraw compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "excalidraw.context.compatibility",
     "excalidraw.context.clarity"
    ]
   },
   {
    "id": "excalidraw.context.compatibility",
    "statement": "Preserve every stated excalidraw public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "excalidraw.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "excalidraw.context.focus",
    "statement": "Preserve the scoped browser drawing and editing workflows, scene state and persistence behavior.",
    "serves": [
     "excalidraw.context.compatibility"
    ]
   },
   {
    "id": "excalidraw.context.implementation",
    "statement": "Implement and validate the complete excalidraw slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "excalidraw.context.charter"
    ],
    "parent": "excalidraw.context.charter"
   },
   {
    "id": "excalidraw",
    "statement": "Build the scoped, recognizable Excalidraw-compatible browser editor described in README.md.",
    "acceptance": {
     "shapes": "Create visible rectangle, ellipse, diamond, directed line and arrow using drag gestures; retain dimensions, order, and normalized reverse-drag bounds.",
     "text": "Create Unicode/multiline standalone text and edit existing text by double-click, preserving identity. After selecting Text and clicking the canvas, ordinary typing, Enter and Unicode insertion immediately enter the text editor without an extra click to restore keyboard focus.",
     "selection": "Select and move/resize artwork; duplicate with fresh ID; delete selected elements; select-all works for multiple shapes. Imported rotated shapes have usable resize handles at their visible rotated corners; dragging a handle changes visible size while preserving ID and angle. Dragging the endpoint of a horizontal or vertical line into the other axis changes the actual directed points and visible line geometry, not only width/height metadata.",
     "history": "Undo and redo creation and deletion, restoring stable element identities and correct content.",
     "view": "Zoom in/out/reset and pan using hand or Space-drag visibly change viewport without mutating scene geometry.",
     "scene": "Open standard v2 .excalidraw files replacing the scene; save compatible JSON preserving imported IDs, geometry, ordering, and stroke style. Preserve imported rotation angles as part of the supported shapes' geometry. This does not require adding a rotation-creation tool.",
     "svg": "Download a standalone SVG with valid viewBox and vector artwork/text corresponding to the visible drawing. The standalone SVG viewBox encloses all visible artwork after imported rotations, including wide, thin rotated rectangles; rotated corners must not be clipped."
    },
    "serves": [
     "excalidraw.context.compatibility"
    ],
    "parent": "excalidraw.context.implementation"
   }
  ],
  "registered": 28,
  "evaluations": [
   {
    "id": "v-rectangle",
    "goalId": "excalidraw",
    "entryId": "shapes",
    "description": "Rectangle creation serializes positive geometry"
   },
   {
    "id": "v-ellipse",
    "goalId": "excalidraw",
    "entryId": "shapes",
    "description": "Ellipse creation preserves dimensions"
   },
   {
    "id": "v-diamond",
    "goalId": "excalidraw",
    "entryId": "shapes",
    "description": "Diamond creation survives export"
   },
   {
    "id": "v-linear",
    "goalId": "excalidraw",
    "entryId": "shapes",
    "description": "Line and arrow preserve separate points and arrowhead"
   },
   {
    "id": "v-text",
    "goalId": "excalidraw",
    "entryId": "text",
    "description": "Standalone text retains Unicode and line breaks"
   },
   {
    "id": "v-move",
    "goalId": "excalidraw",
    "entryId": "selection",
    "description": "Selected rectangle drag changes position and preserves size"
   },
   {
    "id": "v-resize",
    "goalId": "excalidraw",
    "entryId": "selection",
    "description": "Bottom-right handle resizes rectangle"
   },
   {
    "id": "v-history",
    "goalId": "excalidraw",
    "entryId": "history",
    "description": "Undo removes creation and redo restores identity"
   },
   {
    "id": "v-duplicate-delete",
    "goalId": "excalidraw",
    "entryId": "selection",
    "description": "Duplicate creates distinct ID and delete removes selection"
   },
   {
    "id": "v-view",
    "goalId": "excalidraw",
    "entryId": "view",
    "description": "Zoom and hand pan visibly change view without scene geometry edits"
   },
   {
    "id": "v-scene",
    "goalId": "excalidraw",
    "entryId": "scene",
    "description": "Open imports standard v2 scene with stable ID and geometry"
   },
   {
    "id": "v-svg",
    "goalId": "excalidraw",
    "entryId": "svg",
    "description": "SVG export is parseable vector artwork with viewBox"
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 28,
   "total": 28,
   "recordedAt": "2026-11-12T15:11:02.377Z"
  }
 },
 {
  "projectGoal": "flattie.context.charter",
  "key": "testbed/flattie",
  "name": "flattie",
  "summary": "Turn nested data into a flat object whose keys describe each path. A nested city field, for example, can become the key address.city.",
  "goals": [
   {
    "id": "flattie.context.charter",
    "statement": "Deliver the documented flattie compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "flattie.context.compatibility",
     "flattie.context.clarity"
    ]
   },
   {
    "id": "flattie.context.compatibility",
    "statement": "Preserve every stated flattie public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "flattie.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "flattie.context.focus",
    "statement": "Flatten supported nested inputs with precise key composition and empty-value behavior.",
    "serves": [
     "flattie.context.compatibility"
    ]
   },
   {
    "id": "flattie.context.implementation",
    "statement": "Implement and validate the complete flattie slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "flattie.context.charter"
    ],
    "parent": "flattie.context.charter"
   },
   {
    "id": "flattie-core",
    "statement": "Return a new flat object for acyclic objects and arrays without mutation. Join nested string keys and array indices with glue (default dot; empty string also selects dot). Preserve non-object leaves including 0,false,empty string,NaN and function identity. Omit null/undefined and array holes by default; keepNullish true includes these, with holes represented by undefined. Empty containers contribute no keys. Non-object roots return an empty object; null root with default options returns empty object.",
    "acceptance": {
     "nested": "Flatten nested keys: dotted leaves.",
     "arrays": "Flatten root and nested arrays: numeric paths.",
     "glue": "Use custom separator: custom key.",
     "nullish": "Drop nullish values by default: only defined leaves.",
     "keep-nullish": "Preserve nullish when requested: own keys. With nullish preservation enabled, an own __proto__ null leaf remains an own output property; storing it must not substitute for a data property by changing the result prototype.",
     "holes": "Preserve array holes as undefined when requested: indexed own key.",
     "leaves": "Preserve falsy scalar leaves: same values. Ordinary own data keys are preserved even when named __proto__: flattening an own __proto__ scalar leaf produces an own output property with that same value.",
     "empty": "Empty containers contribute no keys: empty object.",
     "invalid-root": "Nonobject and null roots return objects: empty objects.",
     "mutation": "No mutation or reused result: unchanged input."
    },
    "serves": [
     "flattie.context.compatibility"
    ],
    "parent": "flattie.context.implementation"
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "flattie-C01",
    "goalId": "flattie-core",
    "entryId": "nested",
    "description": "Flatten nested keys"
   },
   {
    "id": "flattie-C02",
    "goalId": "flattie-core",
    "entryId": "arrays",
    "description": "Flatten root and nested arrays"
   },
   {
    "id": "flattie-C03",
    "goalId": "flattie-core",
    "entryId": "glue",
    "description": "Use custom separator"
   },
   {
    "id": "flattie-C04",
    "goalId": "flattie-core",
    "entryId": "nullish",
    "description": "Drop nullish values by default"
   },
   {
    "id": "flattie-C05",
    "goalId": "flattie-core",
    "entryId": "keep-nullish",
    "description": "Preserve nullish when requested"
   },
   {
    "id": "flattie-C06",
    "goalId": "flattie-core",
    "entryId": "holes",
    "description": "Preserve array holes as undefined when requested"
   },
   {
    "id": "flattie-C07",
    "goalId": "flattie-core",
    "entryId": "leaves",
    "description": "Preserve falsy scalar leaves"
   },
   {
    "id": "flattie-C08",
    "goalId": "flattie-core",
    "entryId": "empty",
    "description": "Empty containers contribute no keys"
   },
   {
    "id": "flattie-C09",
    "goalId": "flattie-core",
    "entryId": "invalid-root",
    "description": "Nonobject and null roots return objects"
   },
   {
    "id": "flattie-C10",
    "goalId": "flattie-core",
    "entryId": "mutation",
    "description": "No mutation or reused result"
   },
   {
    "id": "flattie-B-root-function",
    "goalId": "flattie-core",
    "entryId": "invalid-root",
    "description": "A callable root is outside object and array inputs even with an enumerable property."
   },
   {
    "id": "flattie-B-frozen-mixed-depth",
    "goalId": "flattie-core",
    "entryId": "mutation",
    "description": "A frozen nested input with an array, a null and signed zero produces independent output."
   },
   {
    "id": "flattie-B-empty-containers-kept-nullish",
    "goalId": "flattie-core",
    "entryId": "empty",
    "description": "Keeping nullish leaves does not turn empty containers into leaves."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 21,
   "total": 21,
   "recordedAt": "2026-11-12T15:11:03.267Z"
  }
 },
 {
  "key": "testbed/incremental-build",
  "name": "incremental-build",
  "summary": "Rebuild the parts of a dependency graph affected by a change and reuse earlier results for the rest. If a build fails, keep the last successful output.",
  "goals": [
   {
    "id": "incremental-build-core",
    "statement": "# Incremental graph builder\n\nImplement a scoped functional adaptation inspired by esbuild incremental build contexts. This is not an esbuild/tinybuild API or JavaScript bundler. Node.js 22+, built-ins only. Export `createBuilder` from `index.mjs`.\n\n`createBuilder({nodes,compile})` returns a context. nodes is an array `{id,source,deps}` with unique nonempty string IDs, string source and ordered array of dependency IDs (default []). `compile({id,source,dependencies})` is a supplied synchronous or asynchronous function returning a string. dependencies is an ordered array `{id,output}` matching deps, including repeated deps. `await context.build(targets)` compiles reachable nodes dependency-first, sequentially; targets is an ordered array. DFS follows target/dependency order, visiting each ID once. Returns `{outputs,built,reused}`: outputs is a plain object containing only target IDs and their output strings; built/reused are ordered arrays listing all reachable visited IDs in DFS postorder. Empty targets returns empty structures.\n\nA successful node cache key comprises its source, ordered dependency IDs and dependency output strings. Cache reuse must skip compile; unchanged output from a rebuilt dependency allows the parent cache to be reused. `update(id,{source,deps})` synchronously changes provided fields of an existing node only; omitted fields stay unchanged. `add({id,source,deps})` adds a node. `remove(id)` removes a node and its cache. These mutations return undefined; tests use valid existing IDs for update/remove and absent IDs for add. `snapshot()` returns the output object from the last successful build, detached. Initial snapshot is {}.\n\nEach build first validates the entire reachable subgraph for missing dependencies and cycles, before any compile call; reject with Error whose `code` is `MISSING_NODE` or `CYCLE`. Unreachable invalid graphs do not block a build. A compile throw/rejection rejects build with that same error object. Failure changes neither committed cache nor snapshot; staged successful compiles must run again on the next attempt. A successful build atomically commits cache and replaces snapshot with outputs. Previously committed cache of unvisited nodes survives. Mutations are made only outside a build. No concurrent builds, watch, disk IO, parsing, bundling or performance timing requirement. `dispose()` synchronously makes later build reject with code `DISPOSED`; repeated dispose is harmless. Returned objects, construction inputs, update deps and compile argument dependencies must not expose mutable context state.\n",
    "acceptance": {
     "order": "Dependency-first stable traversal deduplicates shared nodes.",
     "cache": "Identical rebuild skips compiler and retains unrelated cache.",
     "invalidate": "Source and ordered dependency changes invalidate correctly.",
     "output-key": "Dependency rebuild with identical output preserves parent cache.",
     "missing": "Reachable missing nodes fail validation before compilation; repair succeeds.",
     "cycle": "Reachable cycles fail before compilation; unreachable cycles allowed.",
     "transaction": "Compiler failure rolls back staged cache and snapshot.",
     "mutation": "Add/remove/update change graph across successful builds.",
     "isolation": "Inputs, compiler dependency args and snapshots are detached.",
     "dispose": "Empty builds and idempotent disposal obey lifecycle."
    }
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "incremental-build-V01",
    "goalId": "incremental-build-core",
    "entryId": "order",
    "description": "Dependency-first stable traversal deduplicates shared nodes."
   },
   {
    "id": "incremental-build-V02",
    "goalId": "incremental-build-core",
    "entryId": "cache",
    "description": "Identical rebuild skips compiler and retains unrelated cache."
   },
   {
    "id": "incremental-build-V03",
    "goalId": "incremental-build-core",
    "entryId": "invalidate",
    "description": "Source and ordered dependency changes invalidate correctly."
   },
   {
    "id": "incremental-build-V04",
    "goalId": "incremental-build-core",
    "entryId": "output-key",
    "description": "Dependency rebuild with identical output preserves parent cache."
   },
   {
    "id": "incremental-build-V05",
    "goalId": "incremental-build-core",
    "entryId": "missing",
    "description": "Reachable missing nodes fail validation before compilation; repair succeeds."
   },
   {
    "id": "incremental-build-V06",
    "goalId": "incremental-build-core",
    "entryId": "cycle",
    "description": "Reachable cycles fail before compilation; unreachable cycles allowed."
   },
   {
    "id": "incremental-build-V07",
    "goalId": "incremental-build-core",
    "entryId": "transaction",
    "description": "Compiler failure rolls back staged cache and snapshot."
   },
   {
    "id": "incremental-build-V08",
    "goalId": "incremental-build-core",
    "entryId": "mutation",
    "description": "Add/remove/update change graph across successful builds."
   },
   {
    "id": "incremental-build-V09",
    "goalId": "incremental-build-core",
    "entryId": "isolation",
    "description": "Inputs, compiler dependency args and snapshots are detached."
   },
   {
    "id": "incremental-build-V10",
    "goalId": "incremental-build-core",
    "entryId": "dispose",
    "description": "Empty builds and idempotent disposal obey lifecycle."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:03.696Z"
  }
 },
 {
  "projectGoal": "klona.context.charter",
  "key": "testbed/klona",
  "name": "klona",
  "summary": "Make a deep copy of a JavaScript value so changing nested data in the copy leaves the original intact.",
  "goals": [
   {
    "id": "klona.context.charter",
    "statement": "Deliver the documented klona compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "klona.context.compatibility",
     "klona.context.clarity"
    ]
   },
   {
    "id": "klona.context.compatibility",
    "statement": "Preserve every stated klona public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "klona.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "klona.context.focus",
    "statement": "Clone the supported value types while preserving the documented identity and independence guarantees.",
    "serves": [
     "klona.context.compatibility"
    ]
   },
   {
    "id": "klona.context.implementation",
    "statement": "Implement and validate the complete klona slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "klona.context.charter"
    ],
    "parent": "klona.context.charter"
   },
   {
    "id": "klona-core",
    "statement": "Deep clone acyclic ordinary objects and arrays, Date, RegExp (including lastIndex), Map keys and values, Set elements, ArrayBuffer and typed arrays. Nested mutable values become independent copies, retaining values and container types; primitives including null/undefined and functions pass through unchanged. Clone an own enumerable __proto__ key as a safe data property.",
    "acceptance": {
     "nested": "Deep clone mixed object arrays: equal independent clone.",
     "primitives": "Pass through primitive values: same values.",
     "functions": "Functions retain identity: same function.",
     "date": "Copy timestamp: equal distinct Date.",
     "regexp": "Copy expression flags and lastIndex: equal distinct RegExp. If lastIndex is assigned an ordinary mutable object, the cloned lastIndex is also deeply independent while preserving its value; retaining the original object reference violates nested mutable independence.",
     "map": "Deep clone keys and values: independent key and value.",
     "set": "Deep clone set elements: independent element.",
     "typed-array": "Copy typed array bytes independently: same typed values.",
     "array-buffer": "Copy backing buffer: independent bytes.",
     "proto-key": "Copy unsafe-looking own key safely: own data without pollution."
    },
    "serves": [
     "klona.context.compatibility"
    ],
    "parent": "klona.context.implementation"
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "klona-C01",
    "goalId": "klona-core",
    "entryId": "nested",
    "description": "Deep clone mixed object arrays"
   },
   {
    "id": "klona-C02",
    "goalId": "klona-core",
    "entryId": "primitives",
    "description": "Pass through primitive values"
   },
   {
    "id": "klona-C03",
    "goalId": "klona-core",
    "entryId": "functions",
    "description": "Functions retain identity"
   },
   {
    "id": "klona-C04",
    "goalId": "klona-core",
    "entryId": "date",
    "description": "Copy timestamp"
   },
   {
    "id": "klona-C05",
    "goalId": "klona-core",
    "entryId": "regexp",
    "description": "Copy expression flags and lastIndex"
   },
   {
    "id": "klona-C06",
    "goalId": "klona-core",
    "entryId": "map",
    "description": "Deep clone keys and values"
   },
   {
    "id": "klona-C07",
    "goalId": "klona-core",
    "entryId": "set",
    "description": "Deep clone set elements"
   },
   {
    "id": "klona-C08",
    "goalId": "klona-core",
    "entryId": "typed-array",
    "description": "Copy typed array bytes independently"
   },
   {
    "id": "klona-C09",
    "goalId": "klona-core",
    "entryId": "array-buffer",
    "description": "Copy backing buffer"
   },
   {
    "id": "klona-C10",
    "goalId": "klona-core",
    "entryId": "proto-key",
    "description": "Copy unsafe-looking own key safely"
   },
   {
    "id": "klona-B-typed-families",
    "goalId": "klona-core",
    "entryId": "typed-array",
    "description": "Signed, floating-point and BigInt typed arrays retain their constructors and independent elements."
   },
   {
    "id": "klona-B-array-buffer-mutation",
    "goalId": "klona-core",
    "entryId": "array-buffer",
    "description": "Mutating a copied ArrayBuffer through a view leaves source bytes unchanged."
   },
   {
    "id": "klona-B-frozen-object-function",
    "goalId": "klona-core",
    "entryId": "nested",
    "description": "A frozen nested array is independently cloned and its function element retains identity."
   },
   {
    "id": "klona-B-sparse-array-values",
    "goalId": "klona-core",
    "entryId": "nested",
    "description": "Sparse arrays preserve length and indexed values, with flexible hole ownership."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:04.043Z"
  }
 },
 {
  "projectGoal": "mitt.context.charter",
  "key": "testbed/mitt",
  "name": "mitt",
  "summary": "Let parts of an application communicate through named events. A component can subscribe a handler, receive an event as it happens, and unsubscribe later.",
  "goals": [
   {
    "id": "mitt.context.charter",
    "statement": "Deliver the documented mitt compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "mitt.context.compatibility",
     "mitt.context.clarity"
    ]
   },
   {
    "id": "mitt.context.compatibility",
    "statement": "Preserve every stated mitt public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "mitt.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "mitt.context.focus",
    "statement": "Preserve synchronous event ordering, handler identity and mutation-during-dispatch semantics.",
    "serves": [
     "mitt.context.compatibility"
    ]
   },
   {
    "id": "mitt.context.implementation",
    "statement": "Implement and validate the complete mitt slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "mitt.context.charter"
    ],
    "parent": "mitt.context.charter"
   },
   {
    "id": "mitt-core",
    "statement": "Create independent synchronous event emitters. all is the supplied Map or a new Map; keys may be strings/symbols. on appends handlers, allowing duplicates; emit invokes matching handlers in registration order with payload identity then wildcard handlers with (type,payload). Methods work detached from their object. off(type,handler) removes one matching registration and ignores absent handlers; off(type) removes all for that type. all.clear removes every registration. Matching handler iteration is a snapshot: handlers removed during a dispatch still run for that dispatch, additions wait until next. Handler exceptions propagate and stop subsequent delivery.",
    "acceptance": {
     "payload": "Synchronous ordered payload delivery: same payload ordered.",
     "wildcard": "Typed handlers before wildcard: type payload args.",
     "symbols": "Support symbol event names: symbol delivered.",
     "off-one": "Remove one duplicate only: one delivery.",
     "off-all": "Remove all per type safely: other type retained.",
     "map": "Use supplied registration Map: same map and clear.",
     "isolation": "Separate emitters and detached methods: one event.",
     "snapshot": "Snapshot current typed handler list: removed runs now, addition later.",
     "throw": "Handler exception stops dispatch: same error no later calls.",
     "case-sensitive": "Distinct case and unknown events: one event."
    },
    "serves": [
     "mitt.context.compatibility"
    ],
    "parent": "mitt.context.implementation"
   }
  ],
  "registered": 19,
  "evaluations": [
   {
    "id": "mitt-C01",
    "goalId": "mitt-core",
    "entryId": "payload",
    "description": "Synchronous ordered payload delivery"
   },
   {
    "id": "mitt-C02",
    "goalId": "mitt-core",
    "entryId": "wildcard",
    "description": "Typed handlers before wildcard"
   },
   {
    "id": "mitt-C03",
    "goalId": "mitt-core",
    "entryId": "symbols",
    "description": "Support symbol event names"
   },
   {
    "id": "mitt-C04",
    "goalId": "mitt-core",
    "entryId": "off-one",
    "description": "Remove one duplicate only"
   },
   {
    "id": "mitt-C05",
    "goalId": "mitt-core",
    "entryId": "off-all",
    "description": "Remove all per type safely"
   },
   {
    "id": "mitt-C06",
    "goalId": "mitt-core",
    "entryId": "map",
    "description": "Use supplied registration Map"
   },
   {
    "id": "mitt-C07",
    "goalId": "mitt-core",
    "entryId": "isolation",
    "description": "Separate emitters and detached methods"
   },
   {
    "id": "mitt-C08",
    "goalId": "mitt-core",
    "entryId": "snapshot",
    "description": "Snapshot current typed handler list"
   },
   {
    "id": "mitt-C09",
    "goalId": "mitt-core",
    "entryId": "throw",
    "description": "Handler exception stops dispatch"
   },
   {
    "id": "mitt-C10",
    "goalId": "mitt-core",
    "entryId": "case-sensitive",
    "description": "Distinct case and unknown events"
   },
   {
    "id": "mitt-B-wildcard-throw",
    "goalId": "mitt-core",
    "entryId": "throw",
    "description": "Wildcard exceptions preserve identity and stop remaining wildcard delivery."
   },
   {
    "id": "mitt-B-duplicate-removal-order",
    "goalId": "mitt-core",
    "entryId": "off-one",
    "description": "Removing one duplicate preserves neighboring registrations and leaves one delivery."
   },
   {
    "id": "mitt-B-external-map-updates",
    "goalId": "mitt-core",
    "entryId": "map",
    "description": "Emitter methods share the supplied Map and observe external replacement and clearing."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 19,
   "total": 19,
   "recordedAt": "2026-11-12T15:11:04.500Z"
  }
 },
 {
  "projectGoal": "mri.context.charter",
  "key": "testbed/mri",
  "name": "mri",
  "summary": "Turn command-line arguments into named options and positional values that a program can use.",
  "goals": [
   {
    "id": "mri.context.charter",
    "statement": "Deliver the documented mri compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "mri.context.compatibility",
     "mri.context.clarity"
    ]
   },
   {
    "id": "mri.context.compatibility",
    "statement": "Preserve every stated mri public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "mri.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "mri.context.focus",
    "statement": "Parse argument tokens into the documented positional, alias and option representations.",
    "serves": [
     "mri.context.compatibility"
    ]
   },
   {
    "id": "mri.context.implementation",
    "statement": "Implement and validate the complete mri slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "mri.context.charter"
    ],
    "parent": "mri.context.charter"
   },
   {
    "id": "mri-parse",
    "statement": "Provide parse behavior for mri. Parse ordinary string argv, long flags, short groups, repeated flags, coercion, aliases, defaults, terminator and strict unknown callback.",
    "acceptance": {
     "empty": "No arguments returns {_:[]}.",
     "long-values": "Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text.",
     "short-groups": "In -abc followed by text, a and b are true and c gets the text.",
     "negation": "--no-cache sets cache false; an unvalued flag becomes true.",
     "repetition": "Repeated values accumulate into an ordered array.",
     "terminator": "-- stops option parsing and retains subsequent tokens literally in _."
    },
    "serves": [
     "mri.context.compatibility"
    ],
    "parent": "mri.context.implementation"
   },
   {
    "id": "mri-options",
    "statement": "Provide options behavior for mri. Parse ordinary string argv, long flags, short groups, repeated flags, coercion, aliases, defaults, terminator and strict unknown callback.",
    "acceptance": {
     "string-values": "String declarations preserve numeric text and produce empty string for a valueless flag.",
     "boolean-values": "Boolean declarations parse literal false/true and put other consumed text back into positionals.",
     "aliases": "Alias values mirror their canonical key; declared string type applies through an alias.",
     "defaults": "Defaults fill absent flags and string/boolean defaults establish parsing types.",
     "unknown-stop": "With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops."
    },
    "serves": [
     "mri.context.compatibility"
    ],
    "parent": "mri.context.implementation"
   }
  ],
  "registered": 23,
  "evaluations": [
   {
    "id": "mri-C01",
    "goalId": "mri-parse",
    "entryId": "empty",
    "description": "No arguments returns {_:[]}."
   },
   {
    "id": "mri-C02",
    "goalId": "mri-parse",
    "entryId": "long-values",
    "description": "Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text."
   },
   {
    "id": "mri-C03",
    "goalId": "mri-parse",
    "entryId": "short-groups",
    "description": "In -abc followed by text, a and b are true and c gets the text."
   },
   {
    "id": "mri-C04",
    "goalId": "mri-parse",
    "entryId": "negation",
    "description": "--no-cache sets cache false; an unvalued flag becomes true."
   },
   {
    "id": "mri-C05",
    "goalId": "mri-parse",
    "entryId": "repetition",
    "description": "Repeated values accumulate into an ordered array."
   },
   {
    "id": "mri-C06",
    "goalId": "mri-parse",
    "entryId": "terminator",
    "description": "-- stops option parsing and retains subsequent tokens literally in _."
   },
   {
    "id": "mri-C07",
    "goalId": "mri-options",
    "entryId": "string-values",
    "description": "String declarations preserve numeric text and produce empty string for a valueless flag."
   },
   {
    "id": "mri-C08",
    "goalId": "mri-options",
    "entryId": "boolean-values",
    "description": "Boolean declarations parse literal false/true and put other consumed text back into positionals."
   },
   {
    "id": "mri-C09",
    "goalId": "mri-options",
    "entryId": "aliases",
    "description": "Alias values mirror their canonical key; declared string type applies through an alias."
   },
   {
    "id": "mri-C10",
    "goalId": "mri-options",
    "entryId": "defaults",
    "description": "Defaults fill absent flags and string/boolean defaults establish parsing types."
   },
   {
    "id": "mri-C11",
    "goalId": "mri-options",
    "entryId": "unknown-stop",
    "description": "With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops."
   },
   {
    "id": "mri-B-long-coercion",
    "goalId": "mri-parse",
    "entryId": "long-values",
    "description": "Numeric flag values coerce while negative positional text after the terminator remains literal."
   },
   {
    "id": "mri-B-declared-short-group",
    "goalId": "mri-parse",
    "entryId": "short-groups",
    "description": "Short groups apply declared types and send their explicit value to the last flag."
   },
   {
    "id": "mri-B-boolean-alias-type",
    "goalId": "mri-options",
    "entryId": "boolean-values",
    "description": "A declared boolean type also applies to its alias."
   },
   {
    "id": "mri-B-unknown-negated",
    "goalId": "mri-options",
    "entryId": "unknown-stop",
    "description": "Strict mode passes the spelling of a negated unknown flag and returns the callback result by identity."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 23,
   "total": 23,
   "recordedAt": "2026-11-12T15:11:04.993Z"
  }
 },
 {
  "projectGoal": "obj-str.context.charter",
  "key": "testbed/obj-str",
  "name": "obj-str",
  "summary": "Turn an object of conditions into a CSS class list. Each key becomes a class name when its value is truthy.",
  "goals": [
   {
    "id": "obj-str.context.charter",
    "statement": "Deliver the documented obj-str compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "obj-str.context.compatibility",
     "obj-str.context.clarity"
    ]
   },
   {
    "id": "obj-str.context.compatibility",
    "statement": "Preserve every stated obj-str public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "obj-str.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "obj-str.context.focus",
    "statement": "Make class-string construction follow the documented enumeration order, including inherited enumerable keys, and truthiness rules.",
    "serves": [
     "obj-str.context.compatibility"
    ]
   },
   {
    "id": "obj-str.context.implementation",
    "statement": "Implement and validate the complete obj-str slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "obj-str.context.charter"
    ],
    "parent": "obj-str.context.charter"
   },
   {
    "id": "obj-str-classes",
    "statement": "Convert enumerable object keys with JavaScript truthy values to a space-delimited class-name string. Include inherited enumerable string keys, preserving JavaScript enumeration order.",
    "acceptance": {
     "include-truthy": "Truthy object entries select their keys separated by single spaces.",
     "exclude-falsey": "False, zero, negative zero, empty string, null, undefined and NaN entries are excluded.",
     "truthy-objects": "Objects, arrays and functions are truthy; only their entry names appear.",
     "mixed-spacing": "Falsey entries do not introduce leading, trailing or duplicate separator spaces.",
     "empty-null": "Empty object, null, undefined and booleans return empty string.",
     "literal-keys": "Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace.",
     "enumeration-order": "Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys.",
     "inherited-enumerable": "Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored.",
     "unchanged-input": "Serialization leaves input unchanged and repeated calls reflect current truthiness."
    },
    "serves": [
     "obj-str.context.compatibility"
    ],
    "parent": "obj-str.context.implementation"
   }
  ],
  "registered": 18,
  "evaluations": [
   {
    "id": "obj-str-C01",
    "goalId": "obj-str-classes",
    "entryId": "include-truthy",
    "description": "Truthy object entries select their keys separated by single spaces."
   },
   {
    "id": "obj-str-C02",
    "goalId": "obj-str-classes",
    "entryId": "exclude-falsey",
    "description": "False, zero, negative zero, empty string, null, undefined and NaN entries are excluded."
   },
   {
    "id": "obj-str-C03",
    "goalId": "obj-str-classes",
    "entryId": "truthy-objects",
    "description": "Objects, arrays and functions are truthy; only their entry names appear."
   },
   {
    "id": "obj-str-C04",
    "goalId": "obj-str-classes",
    "entryId": "mixed-spacing",
    "description": "Falsey entries do not introduce leading, trailing or duplicate separator spaces."
   },
   {
    "id": "obj-str-C05",
    "goalId": "obj-str-classes",
    "entryId": "empty-null",
    "description": "Empty object, null, undefined and booleans return empty string."
   },
   {
    "id": "obj-str-C06",
    "goalId": "obj-str-classes",
    "entryId": "literal-keys",
    "description": "Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace."
   },
   {
    "id": "obj-str-C07",
    "goalId": "obj-str-classes",
    "entryId": "enumeration-order",
    "description": "Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys."
   },
   {
    "id": "obj-str-C08",
    "goalId": "obj-str-classes",
    "entryId": "inherited-enumerable",
    "description": "Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored."
   },
   {
    "id": "obj-str-C09",
    "goalId": "obj-str-classes",
    "entryId": "unchanged-input",
    "description": "Serialization leaves input unchanged and repeated calls reflect current truthiness."
   },
   {
    "id": "obj-str-B-hidden-shadow",
    "goalId": "obj-str-classes",
    "entryId": "inherited-enumerable",
    "description": "An own nonenumerable key shadows an inherited enumerable key of the same name."
   },
   {
    "id": "obj-str-B-own-integer-boundaries",
    "goalId": "obj-str-classes",
    "entryId": "enumeration-order",
    "description": "Canonical integer keys precede strings such as leading-zero and fractional keys."
   },
   {
    "id": "obj-str-B-literal-key-whitespace",
    "goalId": "obj-str-classes",
    "entryId": "literal-keys",
    "description": "Leading and trailing whitespace inside included keys is kept verbatim."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 18,
   "total": 18,
   "recordedAt": "2026-11-12T15:11:05.468Z"
  }
 },
 {
  "projectGoal": "p-limit.context.charter",
  "key": "testbed/p-limit",
  "name": "p-limit",
  "summary": "Limit how many asynchronous jobs run at once. Extra jobs wait until a running job frees a slot.",
  "goals": [
   {
    "id": "p-limit.context.charter",
    "statement": "Deliver the documented p-limit compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "p-limit.context.compatibility",
     "p-limit.context.clarity"
    ]
   },
   {
    "id": "p-limit.context.compatibility",
    "statement": "Preserve every stated p-limit public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "p-limit.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "p-limit.context.focus",
    "statement": "Respect concurrency limits while preserving task completion, queue and rejection semantics.",
    "serves": [
     "p-limit.context.compatibility"
    ]
   },
   {
    "id": "p-limit.context.implementation",
    "statement": "Implement and validate the complete p-limit slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "p-limit.context.charter"
    ],
    "parent": "p-limit.context.charter"
   },
   {
    "id": "p-limit-validate",
    "statement": "Concurrency must be a positive integer or Infinity; invalid values throw TypeError.",
    "acceptance": {
     "validate": "Concurrency must be a positive integer or Infinity; invalid values throw TypeError."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-arguments",
    "statement": "limit forwards arguments and adopts synchronous or asynchronous results.",
    "acceptance": {
     "arguments": "limit forwards arguments and adopts synchronous or asynchronous results."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-bound",
    "statement": "At most concurrency tasks run simultaneously; queued tasks all eventually run.",
    "acceptance": {
     "bound": "At most concurrency tasks run simultaneously; queued tasks all eventually run."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-failure",
    "statement": "A synchronous throw rejects its task while subsequent queued work still runs.",
    "acceptance": {
     "failure": "A synchronous throw rejects its task while subsequent queued work still runs."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-counts",
    "statement": "Counts expose active and queued work and return to zero after completion.",
    "acceptance": {
     "counts": "Counts expose active and queued work and return to zero after completion."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-resize",
    "statement": "Raising concurrency starts waiting work without cancelling running work; invalid assignment throws.",
    "acceptance": {
     "resize": "Raising concurrency starts waiting work without cancelling running work; invalid assignment throws."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-map",
    "statement": "map preserves iterable order and supplies value and sequential index; empty input returns [].",
    "acceptance": {
     "map": "map preserves iterable order and supplies value and sequential index; empty input returns []."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-clear",
    "statement": "With rejectOnClear true queued promises reject with AbortError, running work completes.",
    "acceptance": {
     "clear": "With rejectOnClear true queued promises reject with AbortError, running work completes."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   },
   {
    "id": "p-limit-wrapper",
    "statement": "limitFunction forwards arguments and enforces its own concurrency.",
    "acceptance": {
     "wrapper": "limitFunction forwards arguments and enforces its own concurrency."
    },
    "serves": [
     "p-limit.context.compatibility"
    ],
    "parent": "p-limit.context.implementation"
   }
  ],
  "registered": 19,
  "evaluations": [
   {
    "id": "C01",
    "goalId": "p-limit-validate",
    "entryId": "validate",
    "description": "Concurrency must be a positive integer or Infinity; invalid values throw TypeError."
   },
   {
    "id": "C02",
    "goalId": "p-limit-arguments",
    "entryId": "arguments",
    "description": "limit forwards arguments and adopts synchronous or asynchronous results."
   },
   {
    "id": "C03",
    "goalId": "p-limit-bound",
    "entryId": "bound",
    "description": "At most concurrency tasks run simultaneously; queued tasks all eventually run."
   },
   {
    "id": "C04",
    "goalId": "p-limit-failure",
    "entryId": "failure",
    "description": "A synchronous throw rejects its task while subsequent queued work still runs."
   },
   {
    "id": "C05",
    "goalId": "p-limit-counts",
    "entryId": "counts",
    "description": "Counts expose active and queued work and return to zero after completion."
   },
   {
    "id": "C06",
    "goalId": "p-limit-resize",
    "entryId": "resize",
    "description": "Raising concurrency starts waiting work without cancelling running work; invalid assignment throws."
   },
   {
    "id": "C07",
    "goalId": "p-limit-map",
    "entryId": "map",
    "description": "map preserves iterable order and supplies value and sequential index; empty input returns []."
   },
   {
    "id": "C08",
    "goalId": "p-limit-clear",
    "entryId": "clear",
    "description": "With rejectOnClear true queued promises reject with AbortError, running work completes."
   },
   {
    "id": "C09",
    "goalId": "p-limit-wrapper",
    "entryId": "wrapper",
    "description": "limitFunction forwards arguments and enforces its own concurrency."
   },
   {
    "id": "C10",
    "goalId": "p-limit-clear",
    "entryId": "clear",
    "description": "Default clearQueue discards queued work while leaving running work to complete."
   },
   {
    "id": "p-limit-B01",
    "goalId": "p-limit-resize",
    "entryId": "resize",
    "description": "Reducing concurrency preserves already running work and delays queued work until capacity is available."
   },
   {
    "id": "p-limit-B02",
    "goalId": "p-limit-clear",
    "entryId": "clear",
    "description": "Clearing multiple queued tasks rejects each with AbortError and the limiter accepts new work afterward."
   },
   {
    "id": "p-limit-B03",
    "goalId": "p-limit-wrapper",
    "entryId": "wrapper",
    "description": "Two wrapped functions with concurrency one each can run independently while forwarding multiple arguments."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 19,
   "total": 19,
   "recordedAt": "2026-11-12T15:11:05.943Z"
  }
 },
 {
  "projectGoal": "p-map.context.charter",
  "key": "testbed/p-map",
  "name": "p-map",
  "summary": "Apply an asynchronous function to each input with a limit on concurrent work. Results stay in input order even when jobs finish out of order.",
  "goals": [
   {
    "id": "p-map.context.charter",
    "statement": "Deliver the documented p-map compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "p-map.context.compatibility",
     "p-map.context.clarity"
    ]
   },
   {
    "id": "p-map.context.compatibility",
    "statement": "Preserve every stated p-map public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "p-map.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "p-map.context.focus",
    "statement": "Bound mapping concurrency while preserving input ordering and the specified failure behavior.",
    "serves": [
     "p-map.context.compatibility"
    ]
   },
   {
    "id": "p-map.context.implementation",
    "statement": "Implement and validate the complete p-map slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "p-map.context.charter"
    ],
    "parent": "p-map.context.charter"
   },
   {
    "id": "p-map-order",
    "statement": "Results preserve input order despite differing completion times and mapper receives indices.",
    "acceptance": {
     "order": "Results preserve input order despite differing completion times and mapper receives indices."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-empty",
    "statement": "Empty iterable resolves to an empty array.",
    "acceptance": {
     "empty": "Empty iterable resolves to an empty array."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-promises",
    "statement": "Input promise values are awaited before mapping.",
    "acceptance": {
     "promises": "Input promise values are awaited before mapping."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-bound",
    "statement": "concurrency bounds simultaneous mapper invocations.",
    "acceptance": {
     "bound": "concurrency bounds simultaneous mapper invocations."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-async-source",
    "statement": "Async iterable sources are accepted.",
    "acceptance": {
     "async-source": "Async iterable sources are accepted."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-skip",
    "statement": "pMapSkip removes only skipped positions while keeping other result order.",
    "acceptance": {
     "skip": "pMapSkip removes only skipped positions while keeping other result order."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-reject",
    "statement": "By default mapper rejection rejects the returned promise with the original error.",
    "acceptance": {
     "reject": "By default mapper rejection rejects the returned promise with the original error."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-aggregate",
    "statement": "stopOnError false runs all items and rejects AggregateError containing failures in input order.",
    "acceptance": {
     "aggregate": "stopOnError false runs all items and rejects AggregateError containing failures in input order."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-validate",
    "statement": "Invalid concurrency and non-function mapper reject TypeError.",
    "acceptance": {
     "validate": "Invalid concurrency and non-function mapper reject TypeError."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   },
   {
    "id": "p-map-abort",
    "statement": "Already aborted signals reject with the signal reason and do not invoke mapper.",
    "acceptance": {
     "abort": "Already aborted signals reject with the signal reason and do not invoke mapper."
    },
    "serves": [
     "p-map.context.compatibility"
    ],
    "parent": "p-map.context.implementation"
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "C01",
    "goalId": "p-map-order",
    "entryId": "order",
    "description": "Results preserve input order despite differing completion times and mapper receives indices."
   },
   {
    "id": "C02",
    "goalId": "p-map-empty",
    "entryId": "empty",
    "description": "Empty iterable resolves to an empty array."
   },
   {
    "id": "C03",
    "goalId": "p-map-promises",
    "entryId": "promises",
    "description": "Input promise values are awaited before mapping."
   },
   {
    "id": "C04",
    "goalId": "p-map-bound",
    "entryId": "bound",
    "description": "concurrency bounds simultaneous mapper invocations."
   },
   {
    "id": "C05",
    "goalId": "p-map-async-source",
    "entryId": "async-source",
    "description": "Async iterable sources are accepted."
   },
   {
    "id": "C06",
    "goalId": "p-map-skip",
    "entryId": "skip",
    "description": "pMapSkip removes only skipped positions while keeping other result order."
   },
   {
    "id": "C07",
    "goalId": "p-map-reject",
    "entryId": "reject",
    "description": "By default mapper rejection rejects the returned promise with the original error."
   },
   {
    "id": "C08",
    "goalId": "p-map-aggregate",
    "entryId": "aggregate",
    "description": "stopOnError false runs all items and rejects AggregateError containing failures in input order."
   },
   {
    "id": "C09",
    "goalId": "p-map-validate",
    "entryId": "validate",
    "description": "Invalid concurrency and non-function mapper reject TypeError."
   },
   {
    "id": "C10",
    "goalId": "p-map-abort",
    "entryId": "abort",
    "description": "Already aborted signals reject with the signal reason and do not invoke mapper."
   },
   {
    "id": "C11",
    "goalId": "p-map-abort",
    "entryId": "abort",
    "description": "Signal aborted during a mapping rejects with its exact reason."
   },
   {
    "id": "p-map-B01",
    "goalId": "p-map-aggregate",
    "entryId": "aggregate",
    "description": "AggregateError failures retain input order even when asynchronous rejections arrive in reverse order."
   },
   {
    "id": "p-map-B02",
    "goalId": "p-map-skip",
    "entryId": "skip",
    "description": "Asynchronous skip removes only the sentinel, preserving undefined, false and the original mapper indices."
   },
   {
    "id": "p-map-B03",
    "goalId": "p-map-validate",
    "entryId": "validate",
    "description": "Reject invalid concurrency without invoking the mapper and accept Infinity explicitly."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 21,
   "total": 21,
   "recordedAt": "2026-11-12T15:11:06.360Z"
  }
 },
 {
  "projectGoal": "p-retry.context.charter",
  "key": "testbed/p-retry",
  "name": "p-retry",
  "summary": "Retry an asynchronous operation after a failure until it succeeds or its retry policy says to stop.",
  "goals": [
   {
    "id": "p-retry.context.charter",
    "statement": "Deliver the documented p-retry compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "p-retry.context.compatibility",
     "p-retry.context.clarity"
    ]
   },
   {
    "id": "p-retry.context.compatibility",
    "statement": "Preserve every stated p-retry public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "p-retry.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "p-retry.context.focus",
    "statement": "Retry only under the stated policy, retaining error identity, attempt accounting and stop behavior.",
    "serves": [
     "p-retry.context.compatibility"
    ]
   },
   {
    "id": "p-retry.context.implementation",
    "statement": "Implement and validate the complete p-retry slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "p-retry.context.charter"
    ],
    "parent": "p-retry.context.charter"
   },
   {
    "id": "p-retry-success",
    "statement": "The first successful result returns unchanged and attempts start at 1.",
    "acceptance": {
     "success": "The first successful result returns unchanged and attempts start at 1."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-retry",
    "statement": "retries N permits N additional calls; attempts are numbered consecutively.",
    "acceptance": {
     "retry": "retries N permits N additional calls; attempts are numbered consecutively. With retries Infinity and minTimeout 0, retryDelay stays zero even after more than 1,024 consecutive immediate failures. An overflow in an intermediate backoff calculation must not turn a zero delay into NaN."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-exhaust",
    "statement": "Exhaustion rejects with the last original error after retries+1 attempts.",
    "acceptance": {
     "exhaust": "Exhaustion rejects with the last original error after retries+1 attempts."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-zero",
    "statement": "Zero retries executes once and reports failure without retry.",
    "acceptance": {
     "zero": "Zero retries executes once and reports failure without retry."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-abort-error",
    "statement": "Throwing AbortError stops retrying and rejects with its wrapped original Error.",
    "acceptance": {
     "abort-error": "Throwing AbortError stops retrying and rejects with its wrapped original Error."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-hook",
    "statement": "onFailedAttempt receives failure context and is awaited before the next attempt.",
    "acceptance": {
     "hook": "onFailedAttempt receives failure context and is awaited before the next attempt. A terminal ordinary non-network TypeError still invokes and awaits onFailedAttempt once with the failure context before rejection; not retrying is distinct from skipping the callback. For a terminal ordinary TypeError on attempt 1 with retries 3 and minTimeout 1, the failure callback receives the original error, attemptNumber 1, retriesConsumed 0, retriesLeft 3, and retryDelay 0: no retry will be scheduled."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-policy",
    "statement": "shouldRetry false stops further attempts and retains the original error.",
    "acceptance": {
     "policy": "shouldRetry false stops further attempts and retains the original error."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-signal",
    "statement": "Already aborted signal rejects its reason without calling input.",
    "acceptance": {
     "signal": "Already aborted signal rejects its reason without calling input."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-validate",
    "statement": "Invalid retries reject TypeError before calling input.",
    "acceptance": {
     "validate": "Invalid retries reject TypeError before calling input."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-wrapper",
    "statement": "makeRetriable preserves arguments and receiver for every attempt.",
    "acceptance": {
     "wrapper": "makeRetriable preserves arguments and receiver for every attempt."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   },
   {
    "id": "p-retry-type-error",
    "statement": "Ordinary non-network TypeError is not retried.",
    "acceptance": {
     "type-error": "Ordinary non-network TypeError is not retried."
    },
    "serves": [
     "p-retry.context.compatibility"
    ],
    "parent": "p-retry.context.implementation"
   }
  ],
  "registered": 24,
  "evaluations": [
   {
    "id": "C01",
    "goalId": "p-retry-success",
    "entryId": "success",
    "description": "The first successful result returns unchanged and attempts start at 1."
   },
   {
    "id": "C02",
    "goalId": "p-retry-retry",
    "entryId": "retry",
    "description": "retries N permits N additional calls; attempts are numbered consecutively."
   },
   {
    "id": "C03",
    "goalId": "p-retry-exhaust",
    "entryId": "exhaust",
    "description": "Exhaustion rejects with the last original error after retries+1 attempts."
   },
   {
    "id": "C04",
    "goalId": "p-retry-zero",
    "entryId": "zero",
    "description": "Zero retries executes once and reports failure without retry."
   },
   {
    "id": "C05",
    "goalId": "p-retry-abort-error",
    "entryId": "abort-error",
    "description": "Throwing AbortError stops retrying and rejects with its wrapped original Error."
   },
   {
    "id": "C06",
    "goalId": "p-retry-hook",
    "entryId": "hook",
    "description": "onFailedAttempt receives failure context and is awaited before the next attempt."
   },
   {
    "id": "C07",
    "goalId": "p-retry-policy",
    "entryId": "policy",
    "description": "shouldRetry false stops further attempts and retains the original error."
   },
   {
    "id": "C08",
    "goalId": "p-retry-signal",
    "entryId": "signal",
    "description": "Already aborted signal rejects its reason without calling input."
   },
   {
    "id": "C09",
    "goalId": "p-retry-validate",
    "entryId": "validate",
    "description": "Invalid retries reject TypeError before calling input."
   },
   {
    "id": "C10",
    "goalId": "p-retry-wrapper",
    "entryId": "wrapper",
    "description": "makeRetriable preserves arguments and receiver for every attempt."
   },
   {
    "id": "C11",
    "goalId": "p-retry-type-error",
    "entryId": "type-error",
    "description": "Ordinary non-network TypeError is not retried."
   },
   {
    "id": "C12",
    "goalId": "p-retry-retry",
    "entryId": "retry",
    "description": "Backoff delay postpones a retry; minTimeout controls first delay."
   },
   {
    "id": "p-retry-B01",
    "goalId": "p-retry-hook",
    "entryId": "hook",
    "description": "Failure hook reports original errors, attempts, remaining budget and capped exponential delays."
   },
   {
    "id": "p-retry-B02",
    "goalId": "p-retry-wrapper",
    "entryId": "wrapper",
    "description": "Retriable wrapper preserves receiver and each argument through an asynchronous failure and retry."
   },
   {
    "id": "p-retry-B03",
    "goalId": "p-retry-exhaust",
    "entryId": "exhaust",
    "description": "Distinct errors from successive failed attempts preserve the final original error by identity."
   },
   {
    "id": "p-retry-B04",
    "goalId": "p-retry-abort-error",
    "entryId": "abort-error",
    "description": "A string-constructed AbortError stops retries and rejects with an Error carrying the message."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 24,
   "total": 24,
   "recordedAt": "2026-11-12T15:11:06.777Z"
  }
 },
 {
  "projectGoal": "p-timeout.context.charter",
  "key": "testbed/p-timeout",
  "name": "p-timeout",
  "summary": "Give a promise a deadline. If it takes too long, report a timeout or run a caller-supplied fallback.",
  "goals": [
   {
    "id": "p-timeout.context.charter",
    "statement": "Deliver the documented p-timeout compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "p-timeout.context.compatibility",
     "p-timeout.context.clarity"
    ]
   },
   {
    "id": "p-timeout.context.compatibility",
    "statement": "Preserve every stated p-timeout public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "p-timeout.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "p-timeout.context.focus",
    "statement": "Make settlement, timeout and cancellation cleanup follow the documented promise contract.",
    "serves": [
     "p-timeout.context.compatibility"
    ]
   },
   {
    "id": "p-timeout.context.implementation",
    "statement": "Implement and validate the complete p-timeout slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "p-timeout.context.charter"
    ],
    "parent": "p-timeout.context.charter"
   },
   {
    "id": "p-timeout-resolve",
    "statement": "Input fulfillment before timeout returns its value.",
    "acceptance": {
     "resolve": "Input fulfillment before timeout returns its value."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-reject",
    "statement": "Input rejection before timeout retains the original error.",
    "acceptance": {
     "reject": "Input rejection before timeout retains the original error."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-timeout",
    "statement": "An unsettled promise rejects TimeoutError after the deadline.",
    "acceptance": {
     "timeout": "An unsettled promise rejects TimeoutError after the deadline."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-message",
    "statement": "String messages customize TimeoutError; Error messages reject with that same Error.",
    "acceptance": {
     "message": "String messages customize TimeoutError; Error messages reject with that same Error."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-silent",
    "statement": "message false resolves undefined on timeout.",
    "acceptance": {
     "silent": "message false resolves undefined on timeout."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-fallback",
    "statement": "A timeout adopts fallback return value or rejection.",
    "acceptance": {
     "fallback": "A timeout adopts fallback return value or rejection."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-validate",
    "statement": "Zero, negative, NaN or string milliseconds reject TypeError.",
    "acceptance": {
     "validate": "Zero, negative, NaN or string milliseconds reject TypeError."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-clear",
    "statement": "clear disables the timeout while allowing later input settlement.",
    "acceptance": {
     "clear": "clear disables the timeout while allowing later input settlement."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-abort",
    "statement": "Aborting rejects with signal reason; already aborted signals take precedence.",
    "acceptance": {
     "abort": "Aborting rejects with signal reason; already aborted signals take precedence. Even when the signal is already aborted and its reason wins, observe a later losing input rejection so it cannot become an unhandledRejection or terminate a standalone Node process."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-cancel",
    "statement": "Timing out calls an input cancel method.",
    "acceptance": {
     "cancel": "Timing out calls an input cancel method."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   },
   {
    "id": "p-timeout-infinity",
    "statement": "Infinity disables the timer and adopts the input.",
    "acceptance": {
     "infinity": "Infinity disables the timer and adopts the input."
    },
    "serves": [
     "p-timeout.context.compatibility"
    ],
    "parent": "p-timeout.context.implementation"
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "C01",
    "goalId": "p-timeout-resolve",
    "entryId": "resolve",
    "description": "Input fulfillment before timeout returns its value."
   },
   {
    "id": "C02",
    "goalId": "p-timeout-reject",
    "entryId": "reject",
    "description": "Input rejection before timeout retains the original error."
   },
   {
    "id": "C03",
    "goalId": "p-timeout-timeout",
    "entryId": "timeout",
    "description": "An unsettled promise rejects TimeoutError after the deadline."
   },
   {
    "id": "C04",
    "goalId": "p-timeout-message",
    "entryId": "message",
    "description": "String messages customize TimeoutError; Error messages reject with that same Error."
   },
   {
    "id": "C05",
    "goalId": "p-timeout-silent",
    "entryId": "silent",
    "description": "message false resolves undefined on timeout."
   },
   {
    "id": "C06",
    "goalId": "p-timeout-fallback",
    "entryId": "fallback",
    "description": "A timeout adopts fallback return value or rejection."
   },
   {
    "id": "C07",
    "goalId": "p-timeout-validate",
    "entryId": "validate",
    "description": "Zero, negative, NaN or string milliseconds reject TypeError."
   },
   {
    "id": "C08",
    "goalId": "p-timeout-clear",
    "entryId": "clear",
    "description": "clear disables the timeout while allowing later input settlement."
   },
   {
    "id": "C09",
    "goalId": "p-timeout-abort",
    "entryId": "abort",
    "description": "Aborting rejects with signal reason; already aborted signals take precedence."
   },
   {
    "id": "C10",
    "goalId": "p-timeout-cancel",
    "entryId": "cancel",
    "description": "Timing out calls an input cancel method."
   },
   {
    "id": "C11",
    "goalId": "p-timeout-infinity",
    "entryId": "infinity",
    "description": "Infinity disables the timer and adopts the input."
   },
   {
    "id": "C12",
    "goalId": "p-timeout-clear",
    "entryId": "clear",
    "description": "Custom timer adapters are cleared after input fulfillment."
   },
   {
    "id": "p-timeout-B01",
    "goalId": "p-timeout-timeout",
    "entryId": "timeout",
    "description": "Custom setTimeout receives the positive fractional deadline and its callback selects TimeoutError."
   },
   {
    "id": "p-timeout-B02",
    "goalId": "p-timeout-infinity",
    "entryId": "infinity",
    "description": "Infinity adopts late input without scheduling or clearing any custom timer."
   },
   {
    "id": "p-timeout-B03",
    "goalId": "p-timeout-abort",
    "entryId": "abort",
    "description": "Abort preserves an explicit null reason and clears the scheduled timer before settlement is observed."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 21,
   "total": 21,
   "recordedAt": "2026-11-12T15:11:07.210Z"
  }
 },
 {
  "projectGoal": "parser-formatter",
  "key": "testbed/parser-formatter",
  "name": "parser-formatter",
  "summary": "Read and write a small TOML-inspired configuration format so an application can turn text into structured values and serialize them again.",
  "goals": [
   {
    "id": "parser-formatter",
    "statement": "Implement standalone Node ESM index.mjs named exports parse(text) and stringify(object), synchronous and dependency-free. This is an explicitly scoped TOML-inspired subset, not smol-toml compatibility. README defines grammar and failure semantics.",
    "acceptance": {
     "scalars": "Parse assignments with bare keys [A-Za-z0-9_-]+, booleans, signed decimal safe integers, decimal/exponent finite floats and single-line double/basic or single/literal quoted strings. Ignore blank lines, whitespace and # comments outside strings.",
     "escape": "Basic strings decode \\b \\t \\n \\f \\r \\\" \\\\ and \\uXXXX/\\UXXXXXXXX valid Unicode scalars; literal strings do not decode escapes.",
     "paths": "Quoted keys and dotted key paths, and [table.path] headers build nested objects. Whitespace around path dots allowed; quoted dots stay literal.",
     "arrays": "Parse recursively nested arrays, mixed supported types, multiline arrays with comments and optional trailing comma.",
     "inline": "Parse inline tables {key=value,...} including dotted keys and nested arrays/tables; no trailing comma or newline inside inline table.",
     "conflicts": "Duplicate assignments, repeated explicit table headers and scalar/table path collisions throw SyntaxError with positive integer line and column properties.",
     "errors": "Malformed tokens, invalid escapes, unterminated strings/arrays, trailing junk, leading-zero integers, unsafe integers and unsupported constructs throw SyntaxError with positive integer line and column.",
     "roundtrip": "stringify emits valid subset text; parse(stringify(value)) preserves nested object/array/string/boolean/finite safe-number values including empty containers and keys requiring quotes. Does not mutate input.",
     "format": "stringify is deterministic for identical insertion order and idempotent under stringify(parse(stringify(value))). Output layout/order otherwise free.",
     "reject": "stringify rejects null, undefined, bigint, nonfinite/unsafe integer numbers, functions, symbols, dates, cycles and non-object root with TypeError. parse rejects nonstring input with TypeError. Dangerous path segments __proto__, constructor, prototype are rejected by parse/stringify."
    }
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "parser-formatter-visible-01",
    "goalId": "parser-formatter",
    "entryId": "scalars"
   },
   {
    "id": "parser-formatter-visible-02",
    "goalId": "parser-formatter",
    "entryId": "escape"
   },
   {
    "id": "parser-formatter-visible-03",
    "goalId": "parser-formatter",
    "entryId": "paths"
   },
   {
    "id": "parser-formatter-visible-04",
    "goalId": "parser-formatter",
    "entryId": "arrays"
   },
   {
    "id": "parser-formatter-visible-05",
    "goalId": "parser-formatter",
    "entryId": "inline"
   },
   {
    "id": "parser-formatter-visible-06",
    "goalId": "parser-formatter",
    "entryId": "conflicts"
   },
   {
    "id": "parser-formatter-visible-07",
    "goalId": "parser-formatter",
    "entryId": "errors"
   },
   {
    "id": "parser-formatter-visible-08",
    "goalId": "parser-formatter",
    "entryId": "roundtrip"
   },
   {
    "id": "parser-formatter-visible-09",
    "goalId": "parser-formatter",
    "entryId": "format"
   },
   {
    "id": "parser-formatter-visible-10",
    "goalId": "parser-formatter",
    "entryId": "reject"
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:07.646Z"
  }
 },
 {
  "projectGoal": "qss.context.charter",
  "key": "testbed/qss",
  "name": "qss",
  "summary": "Convert between JavaScript objects and URL query strings, including repeated parameters.",
  "goals": [
   {
    "id": "qss.context.charter",
    "statement": "Deliver the documented qss compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "qss.context.compatibility",
     "qss.context.clarity"
    ]
   },
   {
    "id": "qss.context.compatibility",
    "statement": "Preserve every stated qss public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "qss.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "qss.context.focus",
    "statement": "Preserve the documented query encoding, decoding and scalar/array coercion behavior.",
    "serves": [
     "qss.context.compatibility"
    ]
   },
   {
    "id": "qss.context.implementation",
    "statement": "Implement and validate the complete qss slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "qss.context.charter"
    ],
    "parent": "qss.context.charter"
   },
   {
    "id": "qss-encode",
    "statement": "Provide encode behavior for qss. Serialize flat query values and arrays, optional literal prefix; parse simple unescaped keys and URI encoded values with scalar coercion and repeated keys.",
    "acceptance": {
     "scalar-values": "Encode flat string, number and boolean values in enumeration order.",
     "escaped-values": "URI encode keys and values including spaces, ampersands and Unicode.",
     "array-values": "Arrays produce repeated key/value pairs; empty arrays produce no pairs.",
     "undefined-values": "Undefined scalar values are omitted; null serializes as null text.",
     "literal-prefix": "Prefix is prepended literally with no automatic separator; empty input preserves prefix."
    },
    "serves": [
     "qss.context.compatibility"
    ],
    "parent": "qss.context.implementation"
   },
   {
    "id": "qss-decode",
    "statement": "Provide decode behavior for qss. Serialize flat query values and arrays, optional literal prefix; parse simple unescaped keys and URI encoded values with scalar coercion and repeated keys.",
    "acceptance": {
     "typed-values": "Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers.",
     "repeated-keys": "Repeated keys accumulate decoded values in encounter order.",
     "empty-values": "Bare keys and empty assignments decode to empty string; empty query produces {}.",
     "uri-values": "Percent-encoded values decode to text; plus remains a literal plus.",
     "bad-escape": "Malformed percent encoding throws URIError."
    },
    "serves": [
     "qss.context.compatibility"
    ],
    "parent": "qss.context.implementation"
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "qss-C01",
    "goalId": "qss-encode",
    "entryId": "scalar-values",
    "description": "Encode flat string, number and boolean values in enumeration order."
   },
   {
    "id": "qss-C02",
    "goalId": "qss-encode",
    "entryId": "escaped-values",
    "description": "URI encode keys and values including spaces, ampersands and Unicode."
   },
   {
    "id": "qss-C03",
    "goalId": "qss-encode",
    "entryId": "array-values",
    "description": "Arrays produce repeated key/value pairs; empty arrays produce no pairs."
   },
   {
    "id": "qss-C04",
    "goalId": "qss-encode",
    "entryId": "undefined-values",
    "description": "Undefined scalar values are omitted; null serializes as null text."
   },
   {
    "id": "qss-C05",
    "goalId": "qss-encode",
    "entryId": "literal-prefix",
    "description": "Prefix is prepended literally with no automatic separator; empty input preserves prefix."
   },
   {
    "id": "qss-C06",
    "goalId": "qss-decode",
    "entryId": "typed-values",
    "description": "Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers."
   },
   {
    "id": "qss-C07",
    "goalId": "qss-decode",
    "entryId": "repeated-keys",
    "description": "Repeated keys accumulate decoded values in encounter order."
   },
   {
    "id": "qss-C08",
    "goalId": "qss-decode",
    "entryId": "empty-values",
    "description": "Bare keys and empty assignments decode to empty string; empty query produces {}."
   },
   {
    "id": "qss-C09",
    "goalId": "qss-decode",
    "entryId": "uri-values",
    "description": "Percent-encoded values decode to text; plus remains a literal plus."
   },
   {
    "id": "qss-C10",
    "goalId": "qss-decode",
    "entryId": "bad-escape",
    "description": "Malformed percent encoding throws URIError."
   },
   {
    "id": "qss-B-encoded-scalar-coercion",
    "goalId": "qss-decode",
    "entryId": "typed-values",
    "description": "Percent decoding precedes boolean and numeric coercion; casing and nonfinite text stay strings."
   },
   {
    "id": "qss-B-mixed-order",
    "goalId": "qss-encode",
    "entryId": "array-values",
    "description": "Integer-key enumeration, skipped values and array repetitions preserve pair order."
   },
   {
    "id": "qss-B-roundtrip-simple-keys",
    "goalId": "qss-decode",
    "entryId": "uri-values",
    "description": "A round trip with simple keys retains reserved value characters and mixed repeated scalars."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:08.047Z"
  }
 },
 {
  "projectGoal": "quick-lru.context.charter",
  "key": "testbed/quick-lru",
  "name": "quick-lru",
  "summary": "Cache recently used values in memory so callers can look them up again by key. Older entries can be evicted as the cache fills.",
  "goals": [
   {
    "id": "quick-lru.context.charter",
    "statement": "Deliver the documented quick-lru compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "quick-lru.context.compatibility",
     "quick-lru.context.clarity"
    ]
   },
   {
    "id": "quick-lru.context.compatibility",
    "statement": "Preserve every stated quick-lru public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "quick-lru.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "quick-lru.context.focus",
    "statement": "Preserve cache identity, iteration and eviction semantics across generation boundaries.",
    "serves": [
     "quick-lru.context.compatibility"
    ]
   },
   {
    "id": "quick-lru.context.implementation",
    "statement": "Implement and validate the complete quick-lru slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "quick-lru.context.charter"
    ],
    "parent": "quick-lru.context.charter"
   },
   {
    "id": "quick-lru-validate",
    "statement": "Nonpositive maxSize throws TypeError.",
    "acceptance": {
     "validate": "Nonpositive maxSize throws TypeError."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-values",
    "statement": "set/get/has preserve arbitrary key and value identity, including undefined values.",
    "acceptance": {
     "values": "set/get/has preserve arbitrary key and value identity, including undefined values."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-delete",
    "statement": "delete reports removal and clear empties the cache without eviction callback.",
    "acceptance": {
     "delete": "delete reports removal and clear empties the cache without eviction callback."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-update",
    "statement": "Replacing a key exposes only the latest value and one visible entry.",
    "acceptance": {
     "update": "Replacing a key exposes only the latest value and one visible entry."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-pressure",
    "statement": "Sustained insertion evicts old untouched keys and reported size stays within target.",
    "acceptance": {
     "pressure": "Sustained insertion evicts old untouched keys and reported size stays within target."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-expiry",
    "statement": "Per-item maxAge overrides default, expired reads remove entries and notify eviction.",
    "acceptance": {
     "expiry": "Per-item maxAge overrides default, expired reads remove entries and notify eviction."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-ttl",
    "statement": "expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting.",
    "acceptance": {
     "ttl": "expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-iteration",
    "statement": "Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache.",
    "acceptance": {
     "iteration": "Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-resize",
    "statement": "Shrinking removes oldest entries and updates maxSize; invalid resize throws.",
    "acceptance": {
     "resize": "Shrinking removes oldest entries and updates maxSize; invalid resize throws."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   },
   {
    "id": "quick-lru-evict",
    "statement": "evict removes oldest entries with callbacks but keeps at least one live item.",
    "acceptance": {
     "evict": "evict removes oldest entries with callbacks but keeps at least one live item."
    },
    "serves": [
     "quick-lru.context.compatibility"
    ],
    "parent": "quick-lru.context.implementation"
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "C01",
    "goalId": "quick-lru-validate",
    "entryId": "validate",
    "description": "Nonpositive maxSize throws TypeError."
   },
   {
    "id": "C02",
    "goalId": "quick-lru-values",
    "entryId": "values",
    "description": "set/get/has preserve arbitrary key and value identity, including undefined values."
   },
   {
    "id": "C03",
    "goalId": "quick-lru-delete",
    "entryId": "delete",
    "description": "delete reports removal and clear empties the cache without eviction callback."
   },
   {
    "id": "C04",
    "goalId": "quick-lru-update",
    "entryId": "update",
    "description": "Replacing a key exposes only the latest value and one visible entry."
   },
   {
    "id": "C05",
    "goalId": "quick-lru-pressure",
    "entryId": "pressure",
    "description": "Sustained insertion evicts old untouched keys and reported size stays within target."
   },
   {
    "id": "C06",
    "goalId": "quick-lru-expiry",
    "entryId": "expiry",
    "description": "Per-item maxAge overrides default, expired reads remove entries and notify eviction."
   },
   {
    "id": "C07",
    "goalId": "quick-lru-ttl",
    "entryId": "ttl",
    "description": "expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting."
   },
   {
    "id": "C08",
    "goalId": "quick-lru-iteration",
    "entryId": "iteration",
    "description": "Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache."
   },
   {
    "id": "C09",
    "goalId": "quick-lru-resize",
    "entryId": "resize",
    "description": "Shrinking removes oldest entries and updates maxSize; invalid resize throws."
   },
   {
    "id": "C10",
    "goalId": "quick-lru-evict",
    "entryId": "evict",
    "description": "evict removes oldest entries with callbacks but keeps at least one live item."
   },
   {
    "id": "C11",
    "goalId": "quick-lru-values",
    "entryId": "values",
    "description": "Cache preserves Map subclass identity and constructor capacity/age properties."
   },
   {
    "id": "quick-lru-B01",
    "goalId": "quick-lru-iteration",
    "entryId": "iteration",
    "description": "Ascending and descending views, iterator, keys and values expose all entries with arbitrary keys."
   },
   {
    "id": "quick-lru-B02",
    "goalId": "quick-lru-expiry",
    "entryId": "expiry",
    "description": "Default expiry and an immortal per-entry override coexist; peek removes expired entries once."
   },
   {
    "id": "quick-lru-B03",
    "goalId": "quick-lru-evict",
    "entryId": "evict",
    "description": "Default evict removes exactly one oldest entry and preserves the sole remaining entry."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:08.613Z"
  }
 },
 {
  "projectGoal": "redis.context.charter",
  "key": "testbed/redis",
  "name": "redis",
  "summary": "Store and retrieve data through a Redis-compatible network interface. The testbed covers a subset of commands and checks that saved data survives a restart.",
  "goals": [
   {
    "id": "redis.context.charter",
    "statement": "Deliver the documented redis compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "redis.context.compatibility",
     "redis.context.clarity"
    ]
   },
   {
    "id": "redis.context.compatibility",
    "statement": "Preserve every stated redis public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "redis.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "redis.context.focus",
    "statement": "Preserve the bounded RESP2 wire contract, atomic command behavior and durable state across restart.",
    "serves": [
     "redis.context.compatibility"
    ]
   },
   {
    "id": "redis.context.implementation",
    "statement": "Implement and validate the complete redis slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "redis.context.charter"
    ],
    "parent": "redis.context.charter"
   },
   {
    "id": "redis",
    "statement": "Implement a bounded Redis 7.2.6-compatible standalone RESP2 server. See README for launch and scope. No Redis server/library implementation as backend.",
    "acceptance": {
     "wire": "Serve TCP RESP2 with binary-safe bulk strings, null bulk, integer, simple string, error and nested arrays; fragmented requests and pipelines preserve order. PING [message] and ECHO message work. Commands are case insensitive. Interoperate with redis-cli in RESP2 mode.",
     "strings": "SET key value [NX|XX] [PX milliseconds] returns OK or null when condition fails. GET returns bytes or null. MSET atomically sets pairs; MGET returns bytes/null including null for non-string. INCR uses signed 64-bit integer decimal arithmetic; invalid integers return ERR value is not an integer or out of range without mutation. Overflow returns ERR increment or decrement would overflow and preserves value.",
     "keys": "DEL counts existing unique keys; EXISTS counts each argument including repeats; TYPE returns none/string/hash/list/set. Wrong data type returns WRONGTYPE Operation against a key holding the wrong kind of value. GET wrong arity returns ERR wrong number of arguments for 'get' command. Empty aggregate keys disappear.",
     "hashes": "HSET key field value [field value ...] counts new fields, HGET returns bytes/null, HGETALL alternating field/value array (order unrestricted), HDEL counts deleted fields. Missing keys act empty; overwrites preserve other fields.",
     "lists": "LPUSH/RPUSH key element [element ...] return length; LPUSH applies elements leftward in argument order. LRANGE inclusive indices, negative offsets, clipping and empty ranges follow Redis. LPOP/RPOP return removed bulk or null. Missing keys act empty.",
     "sets": "SADD/SREM key member [member ...] count additions/removals once; SCARD cardinality; SMEMBERS unordered array. Binary distinct members remain distinct; missing keys act empty.",
     "expiry": "PEXPIRE key milliseconds returns 1 if present else 0; PTTL returns -2 missing, -1 persistent, or remaining milliseconds. SET clears prior expiry unless PX supplied. PERSIST removes a timeout and returns 1 only when removed. Expired keys behave absent; nonpositive expiry deletes immediately. Large valid millisecond durations retain integer precision: setting PX or PEXPIRE to 8000000000000000513 must yield a positive PTTL no greater than that supplied duration. Rounding a deadline upward is not compatible remaining time.",
     "atomic-durable": "MULTI returns OK, queues commands as QUEUED, EXEC returns ordered results; DISCARD drops queued work. Nested MULTI errors ERR MULTI calls can not be nested. WATCH tracks keys across clients; external mutation causes EXEC null array; UNWATCH clears watches. SAVE returns OK after writing durable state under --dir; orderly termination and relaunch preserve all data types and expiry deadlines. Persistence encoding is free. Expiry within one EXEC uses a consistent logical time: after a queued SET key live PX 1, later queued PTTL/GET in that same EXEC still report the new key as live, even if executing the intervening commands takes longer than one millisecond. Orderly SIGTERM must durably preserve the latest successfully acknowledged writes and deletions before shutdown, including when SAVE was never called and changes made after the most recent SAVE. After process exit, relaunching with the same --dir restores that latest state for strings, hashes, lists and sets, with binary keys and values intact. Deleted keys remain absent. Expiry deadlines remain absolute: downtime counts and keys whose deadlines passed do not reappear. For example, SET k saved; SAVE; SET k later; SIGTERM; restart must yield GET k = later. Explicit SAVE still makes the current state durable before returning OK; shutdown persistence is not limited to that snapshot."
    },
    "serves": [
     "redis.context.compatibility"
    ],
    "parent": "redis.context.implementation"
   }
  ],
  "registered": 53,
  "evaluations": [
   {
    "id": "v-upstream-tcl-five",
    "goalId": "redis",
    "entryId": "wire"
   },
   {
    "id": "v-wire-fragment",
    "goalId": "redis",
    "entryId": "wire"
   },
   {
    "id": "v-wire-cli",
    "goalId": "redis",
    "entryId": "wire"
   },
   {
    "id": "v-strings-batch",
    "goalId": "redis",
    "entryId": "strings"
   },
   {
    "id": "v-strings-incr",
    "goalId": "redis",
    "entryId": "strings"
   },
   {
    "id": "v-keys-count",
    "goalId": "redis",
    "entryId": "keys"
   },
   {
    "id": "v-keys-errors",
    "goalId": "redis",
    "entryId": "keys"
   },
   {
    "id": "v-hash-overwrite",
    "goalId": "redis",
    "entryId": "hashes"
   },
   {
    "id": "v-hash-delete",
    "goalId": "redis",
    "entryId": "hashes"
   },
   {
    "id": "v-list-order",
    "goalId": "redis",
    "entryId": "lists"
   },
   {
    "id": "v-list-pop",
    "goalId": "redis",
    "entryId": "lists"
   },
   {
    "id": "v-set-members",
    "goalId": "redis",
    "entryId": "sets"
   },
   {
    "id": "v-set-removal",
    "goalId": "redis",
    "entryId": "sets"
   },
   {
    "id": "v-expiry-elapse",
    "goalId": "redis",
    "entryId": "expiry"
   },
   {
    "id": "v-expiry-persist",
    "goalId": "redis",
    "entryId": "expiry"
   },
   {
    "id": "v-transaction-exec",
    "goalId": "redis",
    "entryId": "atomic-durable"
   },
   {
    "id": "v-transaction-watch",
    "goalId": "redis",
    "entryId": "atomic-durable"
   },
   {
    "id": "v-persist-types",
    "goalId": "redis",
    "entryId": "atomic-durable"
   },
   {
    "id": "v-persist-expiry",
    "goalId": "redis",
    "entryId": "atomic-durable"
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 53,
   "total": 53,
   "recordedAt": "2026-11-12T15:11:09.114Z"
  }
 },
 {
  "projectGoal": "regexparam.context.charter",
  "key": "testbed/regexparam",
  "name": "regexparam",
  "summary": "Match URL paths against route patterns and build paths from parameter values. For example, /users/:id matches /users/42.",
  "goals": [
   {
    "id": "regexparam.context.charter",
    "statement": "Deliver the documented regexparam compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "regexparam.context.compatibility",
     "regexparam.context.clarity"
    ]
   },
   {
    "id": "regexparam.context.compatibility",
    "statement": "Preserve every stated regexparam public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "regexparam.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "regexparam.context.focus",
    "statement": "Compile the documented route grammar with correct matching boundaries and parameter keys.",
    "serves": [
     "regexparam.context.compatibility"
    ]
   },
   {
    "id": "regexparam.context.implementation",
    "statement": "Implement and validate the complete regexparam slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "regexparam.context.charter"
    ],
    "parent": "regexparam.context.charter"
   },
   {
    "id": "regexparam-parse",
    "statement": "Provide parse behavior for regexparam. Basic static routes, named and optional parameters, suffixes, wildcards, loose matching, RegExp passthrough and route injection.",
    "acceptance": {
     "static-route": "Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash.",
     "root-route": "Root route accepts / and empty path.",
     "named-parameters": "Named parameters capture one nonempty segment each and keys preserve encounter order.",
     "optional-parameter": "Optional trailing named segment may be absent or present.",
     "suffix-parameter": "A parameter with .mp4 suffix captures its stem and rejects other suffixes.",
     "wildcards": "Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash.",
     "loose-boundary": "Loose matching permits following path segments but does not match partial segment prefixes.",
     "regexp-pass-through": "RegExp input is returned by identity and keys is false; loose has no effect."
    },
    "serves": [
     "regexparam.context.compatibility"
    ],
    "parent": "regexparam.context.implementation"
   },
   {
    "id": "regexparam-inject",
    "statement": "Provide inject behavior for regexparam. Basic static routes, named and optional parameters, suffixes, wildcards, loose matching, RegExp passthrough and route injection.",
    "acceptance": {
     "inject-values": "Injection substitutes named and wildcard values, retaining suffixes and trailing slash.",
     "inject-missing": "Absent required value retains the :name marker; absent optional and wildcard segments disappear.",
     "inject-no-values": "Injecting a parameterized route without values throws TypeError."
    },
    "serves": [
     "regexparam.context.compatibility"
    ],
    "parent": "regexparam.context.implementation"
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "regexparam-C01",
    "goalId": "regexparam-parse",
    "entryId": "static-route",
    "description": "Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash."
   },
   {
    "id": "regexparam-C02",
    "goalId": "regexparam-parse",
    "entryId": "root-route",
    "description": "Root route accepts / and empty path."
   },
   {
    "id": "regexparam-C03",
    "goalId": "regexparam-parse",
    "entryId": "named-parameters",
    "description": "Named parameters capture one nonempty segment each and keys preserve encounter order."
   },
   {
    "id": "regexparam-C04",
    "goalId": "regexparam-parse",
    "entryId": "optional-parameter",
    "description": "Optional trailing named segment may be absent or present."
   },
   {
    "id": "regexparam-C05",
    "goalId": "regexparam-parse",
    "entryId": "suffix-parameter",
    "description": "A parameter with .mp4 suffix captures its stem and rejects other suffixes."
   },
   {
    "id": "regexparam-C06",
    "goalId": "regexparam-parse",
    "entryId": "wildcards",
    "description": "Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash."
   },
   {
    "id": "regexparam-C07",
    "goalId": "regexparam-parse",
    "entryId": "loose-boundary",
    "description": "Loose matching permits following path segments but does not match partial segment prefixes."
   },
   {
    "id": "regexparam-C08",
    "goalId": "regexparam-parse",
    "entryId": "regexp-pass-through",
    "description": "RegExp input is returned by identity and keys is false; loose has no effect."
   },
   {
    "id": "regexparam-C09",
    "goalId": "regexparam-inject",
    "entryId": "inject-values",
    "description": "Injection substitutes named and wildcard values, retaining suffixes and trailing slash."
   },
   {
    "id": "regexparam-C10",
    "goalId": "regexparam-inject",
    "entryId": "inject-missing",
    "description": "Absent required value retains the :name marker; absent optional and wildcard segments disappear."
   },
   {
    "id": "regexparam-C11",
    "goalId": "regexparam-inject",
    "entryId": "inject-no-values",
    "description": "Injecting a parameterized route without values throws TypeError."
   },
   {
    "id": "regexparam-B01",
    "goalId": "regexparam-parse",
    "entryId": "optional-parameter",
    "description": "An optional named trailing segment composes with a required parameter and retains capture positions."
   },
   {
    "id": "regexparam-B02",
    "goalId": "regexparam-parse",
    "entryId": "wildcards",
    "description": "A named capture preceding a wildcard preserves both keys and the multisegment capture."
   },
   {
    "id": "regexparam-B03",
    "goalId": "regexparam-inject",
    "entryId": "inject-missing",
    "description": "A missing required token retains its suffix while optional and wildcard segments disappear."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 21,
   "total": 21,
   "recordedAt": "2026-11-12T15:11:09.696Z"
  }
 },
 {
  "projectGoal": "ripgrep.context.charter",
  "key": "testbed/ripgrep",
  "name": "ripgrep",
  "summary": "Search files from the command line for text matching a pattern. The testbed covers which files are searched and how matches are reported.",
  "goals": [
   {
    "id": "ripgrep.context.charter",
    "statement": "Deliver the documented ripgrep compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "ripgrep.context.compatibility",
     "ripgrep.context.clarity"
    ]
   },
   {
    "id": "ripgrep.context.compatibility",
    "statement": "Preserve every stated ripgrep public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "ripgrep.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "ripgrep.context.focus",
    "statement": "Preserve the scoped CLI contract across argument parsing, traversal, matching, output and exit status.",
    "serves": [
     "ripgrep.context.compatibility"
    ]
   },
   {
    "id": "ripgrep.context.implementation",
    "statement": "Implement and validate the complete ripgrep slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "ripgrep.context.charter"
    ],
    "parent": "ripgrep.context.charter"
   },
   {
    "id": "ripgrep-cli",
    "statement": "Recreate the bounded ripgrep 14.1.1 command-line behavior specified in README; expose node index.mjs with actual rg arguments, no custom API.",
    "acceptance": {
     "core": "Recursively search directory operands, default current directory when no paths and stdin is a terminal, and explicit regular files. Regex supports anchors, alternation, grouping, character classes, quantifiers and Unicode-aware matching. Emit matching complete lines once each, including final lines without a newline (output adds newline). Unicode regex semantics include decimal-digit \\d (ASCII 2 and Arabic-Indic ٢, not superscript ²), Unicode word \\w (letters, marks, decimal numbers, connector punctuation and join controls), and script properties such as \\p{Greek}. Dot matches U+2028 inside an LF-delimited line. Quantifiers may be applied consecutively to the same expression: ^a{2}{2}$ matches aaaa, not aa, and is a valid pattern. This requirement includes applying a quantifier to an already quantified expression rather than inheriting a host regex engine rejection.",
     "filters": "Support -i case-insensitive, -v inverted lines, -w Unicode word boundaries, -x whole-line matching; combinations compose. Default matching is case-sensitive. Word boundaries treat U+200C and U+200D as word characters, so -w cat does not match when either is adjacent to cat.",
     "patterns": "Support -F literal patterns, repeated -e patterns as OR, and -- to end option parsing. Patterns are regex by default. In substring-only output, repeated -e alternatives have declared order at the same start offset: -o -e a -e ab on ab prints a, not ab.",
     "output": "Support -n line numbers, -c matched-line counts (omit zero-match files), -l files with matches, --files-without-match files without matches, -H filename prefix, -I suppress filenames, -o nonempty matching substrings. Explicit . traversal prefixes paths with ./; multiple files/recursive output prefixes filenames by default; single explicit file does not. --sort path makes file output deterministic. Preserve explicit file operand order even with --sort path; sort discovered paths within directory traversal. With terminal stdin and no path operand, implicit current-directory traversal omits the ./ prefix reserved for explicit dot. Preserve literal CR content bytes, both before an input LF and at an unterminated line end. Combined -v -o prints the selected inverted lines. -o with context prints matching substrings and normal surrounding context lines.",
     "context": "Support -A N, -B N and -C N context, merge overlapping groups and separate disjoint groups by --. With -n, matching lines use colon and context lines hyphen between number and content; without -n context lines have no prefix for a single file. Disjoint context groups across files also have a standalone -- separator. Explicit -A and -B values override the corresponding -C side regardless of their relative position; for -A 1 -C 2, before-context is 2 and after-context is 1.",
     "walk": "During recursive traversal skip hidden entries and respect .ignore; --hidden includes hidden entries, --no-ignore disables ignore rules. -g glob includes or excludes paths (leading ! excludes); support ** and extension globs. Explicit file operands are searchable even when hidden/ignored. Respect .gitignore within a .git-marked repository. Ignore rules discard unescaped trailing spaces. Command-line include globs may override ignore files. .ignore rules take precedence over .gitignore rules even when the latter occur in a descendant directory. Directory exclusions prune entire subtrees; !**/cache excludes both cache and sub/cache directories. A slash-rooted glob applies only relative to the traversal root; a trailing slash targets directories rather than a same-named regular file. --hidden also allows regular files under .git unless another ignore/filter rule excludes them. An ignore line beginning with \\# or \\! names a literal leading # or ! rather than a comment or negation. During recursive traversal, a descendant directory containing its own .git marker activates its .gitignore there; siblings outside that marked repository still do not apply .gitignore.",
     "streams": "When no path operands and piped stdin exists, search stdin; explicit - also searches stdin. -H names stdin <stdin>. Empty input produces no match; Unicode UTF-8 text is supported. Recursively encountered NUL-containing small binary files are skipped; -a treats NUL as ordinary content and preserves it in output.",
     "exits": "Return 0 when selected lines/files exist, 1 for no selections, 2 for invalid regex, unknown option or inaccessible explicit path. Errors write nonempty stderr; successful ordinary searches have empty stderr. Support -q suppressing stdout with match/no-match status. Diagnostic wording is not prescribed. Every unknown long option is rejected, including --constructor. Quiet mode stops successfully when a match is found before reaching a later inaccessible explicit operand, emitting neither stdout nor a later-path diagnostic. Capture names must be unique throughout the compiled regex, including across repeated -e alternatives. Both ^(?<dup>a)(?<dup>b)$ and -e (?<dup>a) -e (?<dup>b) are invalid: return exit 2, emit a nonempty diagnostic on stderr, and emit no matching output. Named-group syntax does not permit silently discarding names and accepting these invalid expressions."
    },
    "serves": [
     "ripgrep.context.compatibility"
    ],
    "parent": "ripgrep.context.implementation"
   }
  ],
  "registered": 88,
  "evaluations": [
   {
    "id": "V01",
    "goalId": "ripgrep-cli",
    "entryId": "core"
   },
   {
    "id": "V02",
    "goalId": "ripgrep-cli",
    "entryId": "core"
   },
   {
    "id": "V03",
    "goalId": "ripgrep-cli",
    "entryId": "filters"
   },
   {
    "id": "V04",
    "goalId": "ripgrep-cli",
    "entryId": "filters"
   },
   {
    "id": "V05",
    "goalId": "ripgrep-cli",
    "entryId": "filters"
   },
   {
    "id": "V06",
    "goalId": "ripgrep-cli",
    "entryId": "patterns"
   },
   {
    "id": "V07",
    "goalId": "ripgrep-cli",
    "entryId": "patterns"
   },
   {
    "id": "V08",
    "goalId": "ripgrep-cli",
    "entryId": "output"
   },
   {
    "id": "V09",
    "goalId": "ripgrep-cli",
    "entryId": "output"
   },
   {
    "id": "V10",
    "goalId": "ripgrep-cli",
    "entryId": "output"
   },
   {
    "id": "V11",
    "goalId": "ripgrep-cli",
    "entryId": "output"
   },
   {
    "id": "V12",
    "goalId": "ripgrep-cli",
    "entryId": "context"
   },
   {
    "id": "V13",
    "goalId": "ripgrep-cli",
    "entryId": "walk"
   },
   {
    "id": "V14",
    "goalId": "ripgrep-cli",
    "entryId": "walk"
   },
   {
    "id": "V15",
    "goalId": "ripgrep-cli",
    "entryId": "streams"
   },
   {
    "id": "V16",
    "goalId": "ripgrep-cli",
    "entryId": "streams"
   },
   {
    "id": "V17",
    "goalId": "ripgrep-cli",
    "entryId": "exits"
   },
   {
    "id": "V18",
    "goalId": "ripgrep-cli",
    "entryId": "exits"
   },
   {
    "id": "B01",
    "goalId": "ripgrep-cli",
    "entryId": "filters",
    "description": "Unicode word boundaries exclude adjacent Unicode letters"
   },
   {
    "id": "B02",
    "goalId": "ripgrep-cli",
    "entryId": "output",
    "description": "Only nonempty substrings are printed even when regex has empty matches"
   },
   {
    "id": "B03",
    "goalId": "ripgrep-cli",
    "entryId": "walk",
    "description": "Explicit hidden ignored file still searchable"
   },
   {
    "id": "B04",
    "goalId": "ripgrep-cli",
    "entryId": "patterns",
    "description": "Regex metacharacters remain literal with -F and repeated -e"
   },
   {
    "id": "final-rg-class-bracket",
    "goalId": "ripgrep-cli",
    "entryId": "core",
    "description": "A closing bracket at the start of a character class is a literal in positive and negated classes."
   },
   {
    "id": "final-rg-nested-quantifiers",
    "goalId": "ripgrep-cli",
    "entryId": "core",
    "description": "Consecutive braced repetitions can apply to the same expression."
   },
   {
    "id": "final-rg-duplicate-capture-name",
    "goalId": "ripgrep-cli",
    "entryId": "exits",
    "description": "Duplicate capture names are invalid within a pattern and across repeated -e patterns."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 88,
   "total": 88,
   "recordedAt": "2026-11-12T15:11:10.121Z"
  }
 },
 {
  "projectGoal": "rosetta.context.charter",
  "key": "testbed/rosetta",
  "name": "rosetta",
  "summary": "Look up translated messages for a selected language and fill placeholders with values such as a person’s name.",
  "goals": [
   {
    "id": "rosetta.context.charter",
    "statement": "Deliver the documented rosetta compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "rosetta.context.compatibility",
     "rosetta.context.clarity"
    ]
   },
   {
    "id": "rosetta.context.compatibility",
    "statement": "Preserve every stated rosetta public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "rosetta.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "rosetta.context.focus",
    "statement": "Resolve translations using the explicit or selected locale, empty missing translations, and the documented interpolation behavior.",
    "serves": [
     "rosetta.context.compatibility"
    ]
   },
   {
    "id": "rosetta.context.implementation",
    "statement": "Implement and validate the complete rosetta slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "rosetta.context.charter"
    ],
    "parent": "rosetta.context.charter"
   },
   {
    "id": "rosetta-state",
    "statement": "Provide state behavior for rosetta. Default production translation API: locale state, shallow table merging, dot/array key lookup, template interpolation, translation callbacks, missing values and live table access.",
    "acceptance": {
     "initial-locale": "New instance has empty locale; locale truthy argument sets it and falsey arguments query it.",
     "merge-table": "set returns undefined, creates languages and shallowly merges or overrides top-level keys.",
     "live-table": "table returns undefined for missing language and live dictionary reference for existing language.",
     "instance-isolation": "Instances created without shared dictionaries maintain separate locale and translation state."
    },
    "serves": [
     "rosetta.context.compatibility"
    ],
    "parent": "rosetta.context.implementation"
   },
   {
    "id": "rosetta-translate",
    "statement": "Provide translate behavior for rosetta. Default production translation API: locale state, shallow table merging, dot/array key lookup, template interpolation, translation callbacks, missing values and live table access.",
    "acceptance": {
     "basic-translation": "Translation uses selected locale and interpolates provided template data.",
     "locale-override": "Explicit translation locale overrides selection for one call without changing selected locale.",
     "nested-paths": "Translation key supports dotted string and array path including numeric array indices.",
     "template-paths": "Template supports trimmed nested data paths; unresolved/null placeholders become empty strings; zero/false retain text.",
     "callback": "Function translation receives params by identity and its return value is returned.",
     "missing-translation": "Missing locale, missing key, or translation before locale selection quietly returns empty string.",
     "raw-values": "Non-string non-function translation values such as 0, false, null and objects pass through unchanged."
    },
    "serves": [
     "rosetta.context.compatibility"
    ],
    "parent": "rosetta.context.implementation"
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "rosetta-C01",
    "goalId": "rosetta-state",
    "entryId": "initial-locale",
    "description": "New instance has empty locale; locale truthy argument sets it and falsey arguments query it."
   },
   {
    "id": "rosetta-C02",
    "goalId": "rosetta-translate",
    "entryId": "basic-translation",
    "description": "Translation uses selected locale and interpolates provided template data."
   },
   {
    "id": "rosetta-C03",
    "goalId": "rosetta-translate",
    "entryId": "locale-override",
    "description": "Explicit translation locale overrides selection for one call without changing selected locale."
   },
   {
    "id": "rosetta-C04",
    "goalId": "rosetta-translate",
    "entryId": "nested-paths",
    "description": "Translation key supports dotted string and array path including numeric array indices."
   },
   {
    "id": "rosetta-C05",
    "goalId": "rosetta-translate",
    "entryId": "template-paths",
    "description": "Template supports trimmed nested data paths; unresolved/null placeholders become empty strings; zero/false retain text."
   },
   {
    "id": "rosetta-C06",
    "goalId": "rosetta-translate",
    "entryId": "callback",
    "description": "Function translation receives params by identity and its return value is returned."
   },
   {
    "id": "rosetta-C07",
    "goalId": "rosetta-translate",
    "entryId": "missing-translation",
    "description": "Missing locale, missing key, or translation before locale selection quietly returns empty string."
   },
   {
    "id": "rosetta-C08",
    "goalId": "rosetta-state",
    "entryId": "merge-table",
    "description": "set returns undefined, creates languages and shallowly merges or overrides top-level keys."
   },
   {
    "id": "rosetta-C09",
    "goalId": "rosetta-state",
    "entryId": "live-table",
    "description": "table returns undefined for missing language and live dictionary reference for existing language."
   },
   {
    "id": "rosetta-C10",
    "goalId": "rosetta-state",
    "entryId": "instance-isolation",
    "description": "Instances created without shared dictionaries maintain separate locale and translation state."
   },
   {
    "id": "rosetta-C11",
    "goalId": "rosetta-translate",
    "entryId": "raw-values",
    "description": "Non-string non-function translation values such as 0, false, null and objects pass through unchanged."
   },
   {
    "id": "rosetta-B01",
    "goalId": "rosetta-translate",
    "entryId": "locale-override",
    "description": "A missing key in an explicitly selected locale returns empty and leaves the selected locale intact."
   },
   {
    "id": "rosetta-B02",
    "goalId": "rosetta-translate",
    "entryId": "template-paths",
    "description": "Template data traverses an array index and renders zero, false, null and absent nested values."
   },
   {
    "id": "rosetta-B03",
    "goalId": "rosetta-state",
    "entryId": "live-table",
    "description": "A table exposes the shallow merge and remains live when callers edit it."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:10.678Z"
  }
 },
 {
  "projectGoal": "stateful-service",
  "key": "testbed/stateful-service",
  "name": "stateful-service",
  "summary": "Store JSON resources behind an HTTP API. Clients can update a resource by version, so a stale edit cannot overwrite a newer one.",
  "goals": [
   {
    "id": "stateful-service",
    "statement": "Implement a standalone Node ESM index.mjs named export createServer({file}), async or sync, yielding an unlistened node:http Server. No dependencies or external services. The caller listens on loopback port 0. Read this README as the complete benchmark contract. Implement durable resource mutations, optimistic concurrency and durable idempotent creates; errors leave committed state unchanged.",
    "acceptance": {
     "empty": "GET /items returns 200 [] for a missing file.",
     "create": "POST /items with JSON {id,value} creates {id,value,version:1}, status 201. IDs are nonempty ASCII letters/digits/hyphen/underscore; value is any JSON value. GET /items/:id returns it.",
     "list": "GET /items returns resources sorted by id using ascending JS string order, with values intact.",
     "update": "PUT /items/:id body {value} and If-Match decimal version replaces value, increments version once, returns 200 resource. Missing If-Match: 428; stale: 412; missing id:404.",
     "delete": "DELETE /items/:id requires If-Match, returns 200 deleted resource. Subsequent GET is 404. Missing precondition:428; stale:412.",
     "idempotency": "POST accepts optional Idempotency-Key. Same key and structurally equal body returns original 201 resource even after update/restart; different body for same key returns409. Key is scoped to this file and never consumed by failed creates.",
     "conflict": "Duplicate id POST returns409 and changes nothing. Invalid JSON/schema/id returns400. Unknown route returns404. Errors have JSON {error:nonempty string}; extra fields allowed.",
     "durable": "Successful response follows durable persistence; close and new createServer on same file preserves resources, versions and idempotency records. File encoding is implementation-defined.",
     "concurrent": "Concurrent PUTs with the same current If-Match admit exactly one200; others412. No lost commits; server remains usable after errors.",
     "failure": "A write failure returns500 JSON error without committing memory or consuming idempotency key; subsequent reads show prior state and successful writes work after storage restored."
    }
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "stateful-service-visible-01",
    "goalId": "stateful-service",
    "entryId": "empty"
   },
   {
    "id": "stateful-service-visible-02",
    "goalId": "stateful-service",
    "entryId": "create"
   },
   {
    "id": "stateful-service-visible-03",
    "goalId": "stateful-service",
    "entryId": "list"
   },
   {
    "id": "stateful-service-visible-04",
    "goalId": "stateful-service",
    "entryId": "update"
   },
   {
    "id": "stateful-service-visible-05",
    "goalId": "stateful-service",
    "entryId": "delete"
   },
   {
    "id": "stateful-service-visible-06",
    "goalId": "stateful-service",
    "entryId": "idempotency"
   },
   {
    "id": "stateful-service-visible-07",
    "goalId": "stateful-service",
    "entryId": "conflict"
   },
   {
    "id": "stateful-service-visible-08",
    "goalId": "stateful-service",
    "entryId": "durable"
   },
   {
    "id": "stateful-service-visible-09",
    "goalId": "stateful-service",
    "entryId": "concurrent"
   },
   {
    "id": "stateful-service-visible-10",
    "goalId": "stateful-service",
    "entryId": "failure"
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:11.146Z"
  }
 },
 {
  "projectGoal": "task-app",
  "key": "testbed/task-app",
  "name": "task-app",
  "summary": "Manage a to-do list in the browser. People can add, edit, complete, and filter tasks, undo a change, and pick up their list after a reload.",
  "goals": [
   {
    "id": "task-app",
    "statement": "Build the interactive task application defined in README.md, including the synchronous controller contract and browser interface.",
    "acceptance": {
     "add": "Trim titles; ignore blank additions; preserve duplicate titles and insertion order with unique stable string IDs.",
     "edit": "Use one transient edit session: begin, draft, commit trimmed title, cancel unchanged; blank commit deletes; editing another item replaces the session.",
     "completion": "Toggle individual tasks and set all completed, including tasks hidden by a filter; derive counts and allCompleted correctly.",
     "filter": "All/active/completed select visible tasks in insertion order without deleting tasks; changing task completion immediately changes membership.",
     "delete": "Remove by ID and clear completed in all filters; missing IDs and operations with no state change are no-ops.",
     "persist": "Persist committed tasks and filter synchronously through supplied storage, reload faithfully with stable IDs, excluding edit state and undo history.",
     "undo": "Undo the latest actual committed task mutation exactly once, preserving current filter; no-op, edit draft/cancel and filter changes do not consume or replace undo; undo itself persists.",
     "snapshot": "snapshot returns detached data with exact documented fields; separate controllers without shared storage remain isolated.",
     "recovery": "Malformed or invalid persisted records reset to empty/all without throwing; subsequent normal mutations and reload work.",
     "ui": "Provide index.html and a local module script plus the documented accessible interactive browser UI. Automated checks establish static delivery only; separate browser review establishes functionality."
    }
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "visible-01",
    "goalId": "task-app",
    "entryId": "add",
    "description": "Trim titles; ignore blank additions; preserve duplicate titles and insertion order with unique stable string IDs."
   },
   {
    "id": "visible-02",
    "goalId": "task-app",
    "entryId": "edit",
    "description": "Use one transient edit session: begin, draft, commit trimmed title, cancel unchanged; blank commit deletes; editing another item replaces the session."
   },
   {
    "id": "visible-03",
    "goalId": "task-app",
    "entryId": "completion",
    "description": "Toggle individual tasks and set all completed, including tasks hidden by a filter; derive counts and allCompleted correctly."
   },
   {
    "id": "visible-04",
    "goalId": "task-app",
    "entryId": "filter",
    "description": "All/active/completed select visible tasks in insertion order without deleting tasks; changing task completion immediately changes membership."
   },
   {
    "id": "visible-05",
    "goalId": "task-app",
    "entryId": "delete",
    "description": "Remove by ID and clear completed in all filters; missing IDs and operations with no state change are no-ops."
   },
   {
    "id": "visible-06",
    "goalId": "task-app",
    "entryId": "persist",
    "description": "Persist committed tasks and filter synchronously through supplied storage, reload faithfully with stable IDs, excluding edit state and undo history."
   },
   {
    "id": "visible-07",
    "goalId": "task-app",
    "entryId": "undo",
    "description": "Undo the latest actual committed task mutation exactly once, preserving current filter; no-op, edit draft/cancel and filter changes do not consume or replace undo; undo itself persists."
   },
   {
    "id": "visible-08",
    "goalId": "task-app",
    "entryId": "snapshot",
    "description": "snapshot returns detached data with exact documented fields; separate controllers without shared storage remain isolated."
   },
   {
    "id": "visible-09",
    "goalId": "task-app",
    "entryId": "recovery",
    "description": "Malformed or invalid persisted records reset to empty/all without throwing; subsequent normal mutations and reload work."
   },
   {
    "id": "visible-10",
    "goalId": "task-app",
    "entryId": "ui",
    "description": "Provide index.html and a local module script plus the documented accessible interactive browser UI. Automated checks establish static delivery only; separate browser review establishes functionality."
   },
   {
    "id": "task-app-browser-01",
    "goalId": "task-app",
    "entryId": "ui",
    "description": "A fresh Chromium page adds and edits tasks through the UI, undoes a mutation, and restores committed state on reload."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 20,
   "total": 20,
   "recordedAt": "2026-11-12T15:11:11.502Z"
  }
 },
 {
  "projectGoal": "templite.context.charter",
  "key": "testbed/templite",
  "name": "templite",
  "summary": "Fill placeholders in a text template with values from an object, including values nested several levels deep.",
  "goals": [
   {
    "id": "templite.context.charter",
    "statement": "Deliver the documented templite compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "templite.context.compatibility",
     "templite.context.clarity"
    ]
   },
   {
    "id": "templite.context.compatibility",
    "statement": "Preserve every stated templite public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "templite.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "templite.context.focus",
    "statement": "Interpolate the documented paths and values with precise missing-value behavior.",
    "serves": [
     "templite.context.compatibility"
    ]
   },
   {
    "id": "templite.context.implementation",
    "statement": "Implement and validate the complete templite slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "templite.context.charter"
    ],
    "parent": "templite.context.charter"
   },
   {
    "id": "templite-render",
    "statement": "Interpolate double-brace single-line placeholders with trimmed dot paths, array indices, string coercion and empty missing/null values.",
    "acceptance": {
     "object-placeholder": "Simple object placeholder interpolation preserves surrounding literal text.",
     "array-placeholder": "Array indices can supply placeholder values.",
     "nested-path": "Dot paths traverse nested objects and arrays.",
     "trimmed-path": "Whitespace surrounding path text is ignored.",
     "missing-null": "Unresolved paths and null/undefined values produce empty text.",
     "falsey-values": "Resolved zero and false interpolate as their string values.",
     "repeat-placeholder": "Every repeated placeholder is replaced.",
     "literal-multiline": "Literal newlines and unmatched single braces are preserved.",
     "no-html-escape": "Interpolation performs ordinary string conversion without HTML escaping.",
     "immutable-input": "Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged."
    },
    "serves": [
     "templite.context.compatibility"
    ],
    "parent": "templite.context.implementation"
   }
  ],
  "registered": 19,
  "evaluations": [
   {
    "id": "templite-C01",
    "goalId": "templite-render",
    "entryId": "object-placeholder",
    "description": "Simple object placeholder interpolation preserves surrounding literal text."
   },
   {
    "id": "templite-C02",
    "goalId": "templite-render",
    "entryId": "array-placeholder",
    "description": "Array indices can supply placeholder values."
   },
   {
    "id": "templite-C03",
    "goalId": "templite-render",
    "entryId": "nested-path",
    "description": "Dot paths traverse nested objects and arrays."
   },
   {
    "id": "templite-C04",
    "goalId": "templite-render",
    "entryId": "trimmed-path",
    "description": "Whitespace surrounding path text is ignored."
   },
   {
    "id": "templite-C05",
    "goalId": "templite-render",
    "entryId": "missing-null",
    "description": "Unresolved paths and null/undefined values produce empty text."
   },
   {
    "id": "templite-C06",
    "goalId": "templite-render",
    "entryId": "falsey-values",
    "description": "Resolved zero and false interpolate as their string values."
   },
   {
    "id": "templite-C07",
    "goalId": "templite-render",
    "entryId": "repeat-placeholder",
    "description": "Every repeated placeholder is replaced."
   },
   {
    "id": "templite-C08",
    "goalId": "templite-render",
    "entryId": "literal-multiline",
    "description": "Literal newlines and unmatched single braces are preserved."
   },
   {
    "id": "templite-C09",
    "goalId": "templite-render",
    "entryId": "no-html-escape",
    "description": "Interpolation performs ordinary string conversion without HTML escaping."
   },
   {
    "id": "templite-C10",
    "goalId": "templite-render",
    "entryId": "immutable-input",
    "description": "Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged."
   },
   {
    "id": "templite-B01",
    "goalId": "templite-render",
    "entryId": "nested-path",
    "description": "Root arrays and nested arrays interpolate adjacent placeholders while sparse slots render empty."
   },
   {
    "id": "templite-B02",
    "goalId": "templite-render",
    "entryId": "immutable-input",
    "description": "Frozen arrays and objects can be rendered repeatedly while preserving unmatched braces and newlines."
   },
   {
    "id": "templite-B03",
    "goalId": "templite-render",
    "entryId": "no-html-escape",
    "description": "Replacement strings preserve JavaScript replacement markers, HTML and Unicode literally."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 19,
   "total": 19,
   "recordedAt": "2026-11-12T15:11:11.875Z"
  }
 },
 {
  "projectGoal": "tinydate.context.charter",
  "key": "testbed/tinydate",
  "name": "tinydate",
  "summary": "Format dates with a reusable pattern that combines date and time fields with ordinary text.",
  "goals": [
   {
    "id": "tinydate.context.charter",
    "statement": "Deliver the documented tinydate compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "tinydate.context.compatibility",
     "tinydate.context.clarity"
    ]
   },
   {
    "id": "tinydate.context.compatibility",
    "statement": "Preserve every stated tinydate public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "tinydate.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "tinydate.context.focus",
    "statement": "Format supported date tokens predictably while retaining literal text and the documented customization.",
    "serves": [
     "tinydate.context.compatibility"
    ]
   },
   {
    "id": "tinydate.context.implementation",
    "statement": "Implement and validate the complete tinydate slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "tinydate.context.charter"
    ],
    "parent": "tinydate.context.charter"
   },
   {
    "id": "tinydate-format",
    "statement": "Provide format behavior for tinydate. Reusable local-time date formatting, eight built-in tokens and per-formatter custom tokens.",
    "acceptance": {
     "date-tokens": "YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years.",
     "time-tokens": "HH mm ss use local 24-hour values and fff uses three-digit milliseconds.",
     "literal-text": "Literal text and unbraced token names remain unchanged, including empty templates. A literal closing brace without an opening token brace stays literal, for example YYYY} remains YYYY}.",
     "repeat-tokens": "Repeated tokens all render.",
     "reuse-renderer": "The same renderer uses each supplied Date rather than retaining the first date.",
     "unknown-token": "A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering. Inherited Object methods are not built-in tokens: a recognized {toString} token throws TypeError unless explicitly supplied as a custom token.",
     "default-now": "Calling renderer without a date uses current local date/time."
    },
    "serves": [
     "tinydate.context.compatibility"
    ],
    "parent": "tinydate.context.implementation"
   },
   {
    "id": "tinydate-custom",
    "statement": "Provide custom behavior for tinydate. Reusable local-time date formatting, eight built-in tokens and per-formatter custom tokens.",
    "acceptance": {
     "custom-token": "Custom dictionary functions receive the Date and may add tokens.",
     "override-token": "Custom dictionary may override built-in tokens and controls its own padding.",
     "isolated-custom": "Custom token override does not affect another formatter."
    },
    "serves": [
     "tinydate.context.compatibility"
    ],
    "parent": "tinydate.context.implementation"
   }
  ],
  "registered": 21,
  "evaluations": [
   {
    "id": "tinydate-C01",
    "goalId": "tinydate-format",
    "entryId": "date-tokens",
    "description": "YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years."
   },
   {
    "id": "tinydate-C02",
    "goalId": "tinydate-format",
    "entryId": "time-tokens",
    "description": "HH mm ss use local 24-hour values and fff uses three-digit milliseconds."
   },
   {
    "id": "tinydate-C03",
    "goalId": "tinydate-format",
    "entryId": "literal-text",
    "description": "Literal text and unbraced token names remain unchanged, including empty templates."
   },
   {
    "id": "tinydate-C04",
    "goalId": "tinydate-format",
    "entryId": "repeat-tokens",
    "description": "Repeated tokens all render."
   },
   {
    "id": "tinydate-C05",
    "goalId": "tinydate-format",
    "entryId": "reuse-renderer",
    "description": "The same renderer uses each supplied Date rather than retaining the first date."
   },
   {
    "id": "tinydate-C06",
    "goalId": "tinydate-custom",
    "entryId": "custom-token",
    "description": "Custom dictionary functions receive the Date and may add tokens."
   },
   {
    "id": "tinydate-C07",
    "goalId": "tinydate-custom",
    "entryId": "override-token",
    "description": "Custom dictionary may override built-in tokens and controls its own padding."
   },
   {
    "id": "tinydate-C08",
    "goalId": "tinydate-custom",
    "entryId": "isolated-custom",
    "description": "Custom token override does not affect another formatter."
   },
   {
    "id": "tinydate-C09",
    "goalId": "tinydate-format",
    "entryId": "unknown-token",
    "description": "A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering."
   },
   {
    "id": "tinydate-C10",
    "goalId": "tinydate-format",
    "entryId": "default-now",
    "description": "Calling renderer without a date uses current local date/time."
   },
   {
    "id": "tinydate-B01",
    "goalId": "tinydate-format",
    "entryId": "date-tokens",
    "description": "All built-in tokens render together across the lower and upper supported four-digit years."
   },
   {
    "id": "tinydate-B02",
    "goalId": "tinydate-format",
    "entryId": "unknown-token",
    "description": "A recognized unknown token fails at render time and the same token can be defined by another formatter."
   },
   {
    "id": "tinydate-B03",
    "goalId": "tinydate-custom",
    "entryId": "isolated-custom",
    "description": "Multiple custom formatters can override the same token without changing each other or built-in formatting."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 21,
   "total": 21,
   "recordedAt": "2026-11-12T15:11:12.325Z"
  }
 },
 {
  "projectGoal": "yocto-queue.context.charter",
  "key": "testbed/yocto-queue",
  "name": "yocto-queue",
  "summary": "Keep items in the order they arrive. Callers can add to the back, inspect the front, and remove the oldest item first.",
  "goals": [
   {
    "id": "yocto-queue.context.charter",
    "statement": "Deliver the documented yocto-queue compatibility slice with all stated contracts intact. The README scope and exclusions remain authoritative; this is not a claim of full upstream equivalence.",
    "priorities": [
     "yocto-queue.context.compatibility",
     "yocto-queue.context.clarity"
    ]
   },
   {
    "id": "yocto-queue.context.compatibility",
    "statement": "Preserve every stated yocto-queue public behavior, failure semantic and scope boundary. Completion requires all registered acceptance entries, not just the current implementation focus."
   },
   {
    "id": "yocto-queue.context.clarity",
    "statement": "Prefer a coherent implementation whose behavior and meaningful tests are understandable. This is qualitative guidance within the required compatibility scope, not an extra mechanical acceptance claim."
   },
   {
    "id": "yocto-queue.context.focus",
    "statement": "Preserve FIFO order, size and iteration behavior through enqueue, dequeue and clear.",
    "serves": [
     "yocto-queue.context.compatibility"
    ]
   },
   {
    "id": "yocto-queue.context.implementation",
    "statement": "Implement and validate the complete yocto-queue slice. Use the project focus to order investigation and implementation effort; it does not narrow the required feature set.",
    "serves": [
     "yocto-queue.context.charter"
    ],
    "parent": "yocto-queue.context.charter"
   },
   {
    "id": "yocto-queue-empty",
    "statement": "New queues have size 0; dequeue and peek on empty return undefined.",
    "acceptance": {
     "empty": "New queues have size 0; dequeue and peek on empty return undefined."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-fifo",
    "statement": "enqueue accepts values and dequeue returns them FIFO, decreasing size.",
    "acceptance": {
     "fifo": "enqueue accepts values and dequeue returns them FIFO, decreasing size."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-peek",
    "statement": "peek observes the head without removal.",
    "acceptance": {
     "peek": "peek observes the head without removal."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-values",
    "statement": "undefined, null, false and object identities are preserved.",
    "acceptance": {
     "values": "undefined, null, false and object identities are preserved."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-iterate",
    "statement": "Iteration yields FIFO values without consuming them.",
    "acceptance": {
     "iterate": "Iteration yields FIFO values without consuming them."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-clear",
    "statement": "clear removes all entries and the instance remains reusable.",
    "acceptance": {
     "clear": "clear removes all entries and the instance remains reusable."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-drain",
    "statement": "Fully consuming drain yields FIFO values and empties the queue.",
    "acceptance": {
     "drain": "Fully consuming drain yields FIFO values and empties the queue."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-partial-drain",
    "statement": "A partial drain consumes only yielded items.",
    "acceptance": {
     "partial-drain": "A partial drain consumes only yielded items."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-refill",
    "statement": "Repeated emptying and refilling does not retain stale values.",
    "acceptance": {
     "refill": "Repeated emptying and refilling does not retain stale values."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   },
   {
    "id": "yocto-queue-retained-storage",
    "statement": "A queue held at fixed occupancy during sustained enqueue and dequeue operations keeps its retained storage bounded independently of operation count.",
    "acceptance": {
     "retained-storage": "At fixed occupancy, including a size-one queue that never empties between enqueue and dequeue pairs, retained storage stays bounded as the operation count grows."
    },
    "serves": [
     "yocto-queue.context.compatibility"
    ],
    "parent": "yocto-queue.context.implementation"
   }
  ],
  "registered": 20,
  "evaluations": [
   {
    "id": "C01",
    "goalId": "yocto-queue-empty",
    "entryId": "empty",
    "description": "New queues have size 0; dequeue and peek on empty return undefined."
   },
   {
    "id": "C02",
    "goalId": "yocto-queue-fifo",
    "entryId": "fifo",
    "description": "enqueue accepts values and dequeue returns them FIFO, decreasing size."
   },
   {
    "id": "C03",
    "goalId": "yocto-queue-peek",
    "entryId": "peek",
    "description": "peek observes the head without removal."
   },
   {
    "id": "C04",
    "goalId": "yocto-queue-values",
    "entryId": "values",
    "description": "undefined, null, false and object identities are preserved."
   },
   {
    "id": "C05",
    "goalId": "yocto-queue-iterate",
    "entryId": "iterate",
    "description": "Iteration yields FIFO values without consuming them."
   },
   {
    "id": "C06",
    "goalId": "yocto-queue-clear",
    "entryId": "clear",
    "description": "clear removes all entries and the instance remains reusable."
   },
   {
    "id": "C07",
    "goalId": "yocto-queue-drain",
    "entryId": "drain",
    "description": "Fully consuming drain yields FIFO values and empties the queue."
   },
   {
    "id": "C08",
    "goalId": "yocto-queue-partial-drain",
    "entryId": "partial-drain",
    "description": "A partial drain consumes only yielded items."
   },
   {
    "id": "C09",
    "goalId": "yocto-queue-refill",
    "entryId": "refill",
    "description": "Repeated emptying and refilling does not retain stale values."
   },
   {
    "id": "C10",
    "goalId": "yocto-queue-partial-drain",
    "entryId": "partial-drain",
    "description": "Stopping after one drained item leaves the rest available in FIFO order."
   },
   {
    "id": "yocto-queue-B01",
    "goalId": "yocto-queue-drain",
    "entryId": "drain",
    "description": "Draining an empty queue ends immediately and draining an undefined item does not end iteration."
   },
   {
    "id": "yocto-queue-B02",
    "goalId": "yocto-queue-fifo",
    "entryId": "fifo",
    "description": "Interleaved dequeue and enqueue preserve the order of earlier and later values across independent instances."
   },
   {
    "id": "yocto-queue-B03",
    "goalId": "yocto-queue-clear",
    "entryId": "clear",
    "description": "Repeated clear after interleaved operations resets peek, iteration and size before refill."
   }
  ],
  "baseline": {
   "status": "pass",
   "passed": 19,
   "total": 19,
   "recordedAt": "2026-11-12T15:11:12.813Z"
  }
 }
];
