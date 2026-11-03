import { goal } from "./define.ts";

export default goal({
  id: "publishable",
  statement:
    "The package can be published as it stands: named @agrestic/engine, an ES module under the MIT license, " +
    "whose build writes the entry point and type declarations its package.json names.",
  hold: { choice: { name: "@agrestic/engine", type: "module", license: "MIT" } },
  serves: ["phase.observe"],
  measure: {
    from: "artifact:publish",
    version: 1,
    check: (found: { package: Record<string, unknown>; entry: string | null; types: string | null; built: { entry: boolean; types: boolean } }, want: Record<string, string>) => {
      const wrong = Object.entries(want)
        .filter(([k, v]) => found.package[k] !== v)
        .map(([k, v]) => `${k} should be ${v}, is ${String(found.package[k])}`);
      if (!found.entry) wrong.push("package.json names no entry point");
      else if (!found.built.entry) wrong.push(`the build did not write ${found.entry}`);
      if (!found.types) wrong.push("package.json names no type declarations");
      else if (!found.built.types) wrong.push(`the build did not write ${found.types}`);
      return wrong.length ? { pass: false, reason: wrong.join("; ") } : true;
    },
  },
});
