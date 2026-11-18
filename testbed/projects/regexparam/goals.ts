import { compatibilitySlice } from "@agrestic/engine/stdlib";

export default compatibilitySlice({
  project: "regexparam",
  scope: "README.md",
  owner: "op:kyle",
  nextReview: { on: "replay-evaluated" },
  focus: "Compile the documented route grammar with correct matching boundaries and parameter keys.",
  goals: [
    {
      id: "regexparam-parse",
      statement: "Provide parse behavior for regexparam. Basic static routes, named and optional parameters, suffixes, wildcards, loose matching, RegExp passthrough and route injection.",
      acceptance: {
        "static-route": "Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash.",
        "root-route": "Root route accepts / and empty path.",
        "named-parameters": "Named parameters capture one nonempty segment each and keys preserve encounter order.",
        "optional-parameter": "Optional trailing named segment may be absent or present.",
        "suffix-parameter": "A parameter with .mp4 suffix captures its stem and rejects other suffixes.",
        wildcards: "Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash.",
        "loose-boundary": "Loose matching permits following path segments but does not match partial segment prefixes.",
        "regexp-pass-through": "RegExp input is returned by identity and keys is false; loose has no effect.",
      },
    },
    {
      id: "regexparam-inject",
      statement: "Provide inject behavior for regexparam. Basic static routes, named and optional parameters, suffixes, wildcards, loose matching, RegExp passthrough and route injection.",
      acceptance: {
        "inject-values": "Injection substitutes named and wildcard values, retaining suffixes and trailing slash.",
        "inject-missing": "Absent required value retains the :name marker; absent optional and wildcard segments disappear.",
        "inject-no-values": "Injecting a parameterized route without values throws TypeError.",
      },
    },
  ],
});
