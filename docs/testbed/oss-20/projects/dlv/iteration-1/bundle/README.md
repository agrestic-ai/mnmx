# dlv scoped reconstruction requirements

Implement a dependency-free JavaScript library for Node.js 22 or newer. Supply package.json with type=module and index.js as a directly importable ESM entry. Public API: `default dlv(object, path, defaultValue?)`. Only the stated API is required; no original package installation is needed.

Read dotted string paths or arrays of string/number segments without mutation. Missing or undefined terminal values return the optional default (undefined if omitted); terminal null, false, zero and empty string remain values. Nullish intermediate/root values safely yield the default. Empty array path returns root. Undefined path throws TypeError (chosen compatibility contract despite README conflict).

Excluded from this replay scope: escaped dots/bracket syntax, setters, inherited-property policy beyond normal JS lookup, browser/CommonJS builds, types, size targets. Inputs are acyclic unless a requirement explicitly states otherwise. No internal architecture, algorithm or source similarity is required.

goals.json is an array of declarative Agrestic goal specs. The harness hydrates each through goal(); do not import the Agrestic engine into this library. id is a stable goal identity; statement describes the required behavior; acceptance maps stable entry IDs to observable checks. owner, nextReview, hold and measure are harness metadata, not library API. Every acceptance entry and statement applies together. Build the complete stated scope, with meaningful tests, and document any ambiguity in BUILDER-REPORT.md.
