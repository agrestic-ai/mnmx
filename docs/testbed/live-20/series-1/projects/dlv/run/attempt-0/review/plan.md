Review plan

Read complete fixed README and goals.json, including scope exclusions, before candidate source. Independently copy frozen candidate to a fresh temporary directory and rerun every registered suite from measurement evidenceIdentity.suiteCommands. Inspect public implementation and run at least two additional scoped edge checks. Judge only reproduced scoped violations, citing exact goal and entry; preserve logs, scripts, and JSON.

Fixed bundle:
# dlv scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `default dlv(object, path, defaultValue?)`. Only the stated API is required; no original package installation is needed.

Read dotted string paths or arrays of string/number segments without mutation. Missing or undefined terminal values return the optional default (undefined if omitted); terminal null, false, zero and empty string remain values. Nullish intermediate/root values safely yield the default. Empty array path returns root. Undefined path throws TypeError (chosen compatibility contract despite README conflict).

Excluded from this replay scope: escaped dots/bracket syntax, setters, inherited-property policy beyond normal JS lookup, browser/CommonJS builds, types, size targets. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.

[
  {
    "id": "dlv-core",
    "statement": "Read dotted string paths or arrays of string/number segments without mutation. Missing or undefined terminal values return the optional default (undefined if omitted); terminal null, false, zero and empty string remain values. Nullish intermediate/root values safely yield the default. Empty array path returns root. Undefined path throws TypeError (chosen compatibility contract despite README conflict).",
    "owner": "op:kyle",
    "nextReview": {
      "on": "replay-evaluated"
    },
    "hold": {
      "max": 0
    },
    "measure": {
      "demonstrated": true
    },
    "acceptance": {
      "nested": "Read dotted nested path: 7.",
      "array-path": "Array segments preserve literal dots: 8.",
      "missing": "Missing path uses default: fallback.",
      "undefined": "Explicit undefined uses default: 9.",
      "falsy": "Defined falsy terminal values survive: original values.",
      "null-root": "Nullish roots and intermediate are safe: default.",
      "reference": "Return nested value by reference: same identity.",
      "empty-path": "Empty array returns root: same root.",
      "invalid-path": "Undefined path fails: TypeError.",
      "no-default": "Absent default remains undefined: undefined."
    }
  }
]
