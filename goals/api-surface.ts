import { goal } from "./define.ts";

/** The names a harness codes against: the design's calls, and what it needs around them. */
export const REQUIRED = ["goal", "resolve", "read", "check", "submit", "series", "ed25519Signer", "KeyRing", "attest", "GitStore", "MemoryStore"] as const;

export default goal({
  id: "api.surface",
  statement:
    "The package exports goal, resolve, read, check, submit and series, and what a harness needs around them: ed25519Signer to sign, " +
    "KeyRing to trust, attest to attest, and GitStore and MemoryStore to store. read, check and submit may be methods of an exported engine.",
  hold: { choice: [...REQUIRED] },
  serves: ["headless"],
  measure: {
    from: "artifact:exports",
    version: 1,
    check: (found: { names: string[]; methods: string[] }, required: string[]) => {
      const have = new Set([...found.names, ...found.methods]);
      const missing = required.filter((n) => !have.has(n));
      return missing.length ? { pass: false, reason: `missing ${missing.join(", ")}` } : true;
    },
  },
});
