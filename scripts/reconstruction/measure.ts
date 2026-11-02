/**
 * Measure a reconstruction of Agrestic against Agrestic's own goals, using the
 * engine itself. This script is the trusted runner: it runs the expensive work
 * (install, typecheck, test, build, export listing) and attests the results;
 * the engine then checks them against the holds in goals/.
 *
 *   node scripts/reconstruction/measure.ts <sandbox-dir> [--out results.json]
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Engine, MemoryStore, attest, ed25519Signer, KeyRing, type Attestation, type Patch } from "@agrestic/engine";
import goals from "../../goals/index.ts";

const [sandboxArg, ...rest] = process.argv.slice(2);
if (!sandboxArg) throw new Error("usage: measure.ts <sandbox-dir> [--out file]");
const sandbox = resolve(sandboxArg);
const out = rest[rest.indexOf("--out") + 1];

const run = (cmd: string, args: string[]) => {
  const r = spawnSync(cmd, args, { cwd: sandbox, encoding: "utf8", env: process.env, maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, text: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
};

// ---- the expensive, non-deterministic work happens here, beforehand

const pkg = JSON.parse(readFileSync(join(sandbox, "package.json"), "utf8")) as Record<string, unknown>;
const scripts = (pkg["scripts"] ?? {}) as Record<string, string>;

if (pkg["devDependencies"] || pkg["dependencies"]) run("npm", ["install", "--silent", "--no-audit", "--no-fund"]);

const tc = scripts["typecheck"] ? run("npm", ["run", "typecheck", "--silent"]) : run("npx", ["tsc", "--noEmit"]);
const typecheck = { ok: tc.ok, errors: tc.ok ? 0 : Math.max(1, (tc.text.match(/error TS\d+/g) ?? []).length) };

const t = run("npm", ["test", "--silent"]);
const tests = parseTests(t.text, t.ok);

const build = scripts["build"] ? run("npm", ["run", "build", "--silent"]) : { ok: false, text: "no build script" };
const exportsFound = build.ok ? await listExports(sandbox, pkg) : { names: [], methods: [] };

// ---- attest and check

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

const inputs: Attestation[] = [
  attest(runner, { name: "artifact:package", subject, content: pkg }),
  attest(runner, { name: "artifact:typecheck", subject, content: typecheck }),
  attest(runner, { name: "artifact:tests", subject, content: tests }),
  attest(runner, { name: "artifact:exports", subject, content: exportsFound }),
];

const preview = await engine.check({
  requestId: `reconstruction:${subject.slice(0, 12)}`,
  goal: "agrestic",
  base,
  change: { files: {} },
  actor,
  onBehalfOf: "op:kyle",
  why: "measure a reconstruction built from the goals alone",
  inputs,
});

const report = {
  sandbox,
  verdict: preview.verdict,
  blocks: preview.blocks,
  results: preview.results.map((r) => ({ goal: r.goal, verdict: r.verdict, value: r.value, bound: r.bound, reason: r.reason })),
  artifacts: { typecheck, tests, exports: exportsFound, package: { name: pkg["name"], type: pkg["type"], license: pkg["license"], dependencies: pkg["dependencies"] ?? {} } },
  tail: { typecheck: tail(tc.text), tests: tail(t.text), build: tail(build.text) },
};

console.log(`verdict: ${report.verdict}`);
for (const r of report.results) console.log(`  ${r.verdict.padEnd(7)} ${r.goal}${r.value !== undefined ? ` = ${r.value}` : ""}${r.reason ? ` — ${r.reason}` : ""}`);
if (out) writeFileSync(out, JSON.stringify(report, null, 2) + "\n");

// ---- helpers

function parseTests(text: string, ok: boolean): { ok: boolean; passed: number; failed: number; runner: string } {
  const node = /ℹ pass (\d+)[\s\S]*?ℹ fail (\d+)/.exec(text);
  if (node) return { ok, passed: +node[1]!, failed: +node[2]!, runner: "node:test" };
  const vitest = /Tests\s+(?:(\d+) failed \| )?(\d+) passed/.exec(text);
  if (vitest) return { ok, passed: +vitest[2]!, failed: +(vitest[1] ?? 0), runner: "vitest" };
  const jest = /Tests:\s+(?:(\d+) failed, )?(\d+) passed/.exec(text);
  if (jest) return { ok, passed: +jest[2]!, failed: +(jest[1] ?? 0), runner: "jest" };
  return { ok, passed: 0, failed: ok ? 0 : 1, runner: "unknown" };
}

/**
 * Top-level export names, plus every member name declared in the package's
 * type declarations: read, check and submit may live on an engine object,
 * whether it comes from a class or a factory.
 */
async function listExports(dir: string, p: Record<string, unknown>): Promise<{ names: string[]; methods: string[] }> {
  const exp = p["exports"] as Record<string, unknown> | string | undefined;
  let entry: unknown = typeof exp === "string" ? exp : exp?.["."] ?? p["main"] ?? p["module"];
  if (entry && typeof entry === "object") entry = (entry as Record<string, unknown>)["import"] ?? (entry as Record<string, unknown>)["default"];
  if (typeof entry !== "string") return { names: [], methods: [] };
  const mod = (await import(pathToFileURL(join(dir, entry)).href)) as Record<string, unknown>;
  const names = Object.keys(mod).sort();
  const methods = new Set<string>();
  const declarations = join(dir, entry).replace(/\.[cm]?js$/, "").replace(/\/[^/]*$/, "");
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".d.ts")) {
        for (const m of readFileSync(full, "utf8").matchAll(/^\s+(?:readonly\s+)?([A-Za-z_]\w*)\??\s*(?:\(|:\s*\()/gm)) methods.add(m[1]!);
      }
    }
  };
  if (existsSync(declarations)) walk(declarations);
  return { names, methods: [...methods].sort() };
}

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

function tail(text: string, lines = 15): string {
  return text.trim().split("\n").slice(-lines).join("\n");
}
