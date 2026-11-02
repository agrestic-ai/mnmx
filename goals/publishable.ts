import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "publishable",
  statement: "The package is publishable as-is: named @agrestic/engine, an ES module with typed exports, built to dist, MIT licensed.",
  owner: "op:kyle",
  hold: { choice: { name: "@agrestic/engine", type: "module", license: "MIT" } },
  measure: {
    from: "artifact:package",
    version: 1,
    check: (pkg: Record<string, unknown>, want: Record<string, string>) => {
      const wrong = Object.entries(want).filter(([k, v]) => pkg[k] !== v).map(([k, v]) => `${k} should be ${v}, is ${String(pkg[k])}`);
      if (!pkg["exports"] && !pkg["main"]) wrong.push("no exports or main");
      if (!pkg["types"] && !JSON.stringify(pkg["exports"] ?? {}).includes("types")) wrong.push("no types entry");
      return wrong.length ? { pass: false, reason: wrong.join("; ") } : true;
    },
  },
  ...review,
});
