/**
 * Measure a reconstruction of Agrestic against Agrestic's own goals, using the
 * engine itself. The shared runner does the expensive work and attests it; the
 * engine then checks the results against the holds in goals/.
 *
 *   npm run measure -- <sandbox-dir> [--out results.json]
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Engine, MemoryStore, ed25519Signer, KeyRing, type Patch } from "@agrestic/engine";
import goals from "../../goals/index.ts";
import { run } from "../runner.ts";

const [sandboxArg, ...rest] = process.argv.slice(2);
if (!sandboxArg) throw new Error("usage: measure.ts <sandbox-dir> [--out file]");
const sandbox = resolve(sandboxArg);
const out = rest.includes("--out") ? rest[rest.indexOf("--out") + 1] : undefined;

const { signer: runner, publicKey } = ed25519Signer("runner:reconstruction");
const { signer: engineSigner, publicKey: enginePk } = ed25519Signer("engine:reconstruction");
const { signer: actor, publicKey: actorPk } = ed25519Signer("agent:reconstructor@fresh-context");
// The accountable person must be in the ring too: an agent cannot act for a name nobody vouches for.
const { publicKey: kylePk } = ed25519Signer("op:kyle");
const trust = new KeyRing().add(runner.id, publicKey).add(engineSigner.id, enginePk).add(actor.id, actorPk).add("op:kyle", kylePk);

const store = new MemoryStore();
const base = store.seed("main", manifest(sandbox));
const engine = new Engine<Patch>({ goals, store, signer: engineSigner, trust });
const subject = await store.candidate("main", base, base, { files: {} });
const found = await run(sandbox, subject, goals, runner);

const preview = await engine.check({
  requestId: `reconstruction:${subject.slice(0, 12)}`,
  goal: "agrestic",
  base,
  change: { files: {} },
  actor,
  onBehalfOf: "op:kyle",
  why: "measure a reconstruction built from the goals alone",
  inputs: found.inputs,
});

const report = {
  sandbox,
  verdict: preview.verdict,
  blocks: preview.blocks,
  results: preview.results.map((r) => ({ goal: r.goal, verdict: r.verdict, value: r.value, bound: r.bound, reason: r.reason })),
  mistagged: found.mistagged,
  undemonstrated: found.undemonstrated,
  artifacts: found.artifacts,
  tail: found.tail,
};

console.log(`verdict: ${report.verdict}`);
for (const r of report.results) console.log(`  ${r.verdict.padEnd(7)} ${r.goal}${r.value !== undefined ? ` = ${r.value}` : ""}${r.reason ? ` — ${r.reason}` : ""}`);
for (const m of report.mistagged) console.log(`  mistagged: ${m}`);
for (const u of report.undemonstrated) console.log(`  undemonstrated: ${u}`);
if (out) writeFileSync(out, JSON.stringify(report, null, 2) + "\n");

/** The reconstruction's source files, so the subject hash names exactly this state. */
function manifest(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      if (name === "node_modules" || name === "dist" || name === ".git") continue;
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|json|md)$/.test(name)) files[full.slice(dir.length + 1)] = readFileSync(full, "utf8");
    }
  };
  if (existsSync(dir)) walk(dir);
  return files;
}
