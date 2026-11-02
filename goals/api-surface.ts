import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

/** The names from the design. read, check and submit may be methods on an exported engine. */
export const REQUIRED = ["goal", "resolve", "read", "check", "submit", "series"] as const;

export default goal({
  id: "api.surface",
  statement:
    "One package, @agrestic/engine, exports goal, resolve, read, check, submit and series, plus what a harness needs to sign, attest " +
    "and store. read, check and submit may be methods of an exported engine rather than free functions.",
  owner: "op:kyle",
  hold: { choice: [...REQUIRED] },
  measure: {
    from: "artifact:exports",
    version: 1,
    check: (found: { names: string[]; methods: string[] }, required: string[]) => {
      const have = new Set([...found.names, ...found.methods]);
      const missing = required.filter((n) => !have.has(n));
      return missing.length ? { pass: false, reason: `missing ${missing.join(", ")}` } : true;
    },
  },
  ...review,
});
