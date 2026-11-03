import { goal } from "./define.ts";

/** Modules that would let the package listen or serve: a headless engine imports none of them. */
export const NETWORK = ["node:http", "node:https", "node:http2", "node:net", "node:tls", "node:dgram"] as const;

export default goal({
  id: "headless",
  statement:
    "Agrestic is headless: harnesses choose the work and run it, and drive the engine through read, check and submit. " +
    "The package ships no command-line program, and nothing in it listens on a network.",
  hold: { choice: [...NETWORK] },
  serves: ["constraints"],
  measure: {
    from: "artifact:surface",
    version: 1,
    check: (found: { bin: string[]; imports: string[] }, network: string[]) => {
      const wrong = [...found.bin.map((b) => `ships a program: ${b}`), ...found.imports.filter((i) => network.includes(i)).map((i) => `imports ${i}`)];
      return wrong.length ? { pass: false, reason: wrong.join("; ") } : true;
    },
  },
});
