/**
 * The trusted runner: it does the expensive, non-deterministic work on a
 * checked-out package (install, strict typecheck, tests, build, export and
 * import listing) and attests what it found about one subject, so the engine
 * can check the goals' holds against it. Both the reconstruction measure and
 * this repository's own harness run it.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { acceptanceInput, attest, type Attestation, type Goal, type Hash, type Signer } from "@agrestic/engine";

export type Run = {
  inputs: Attestation[];
  /** Tags that demonstrate nothing: a title naming several entries, or an entry that does not exist. */
  mistagged: string[];
  /** goal#entry for every entry of a demonstrated goal that no passing test names. */
  undemonstrated: string[];
  artifacts: { typecheck: unknown; tests: unknown; publish: unknown; surface: unknown; exports: unknown };
  tail: { typecheck: string; tests: string; build: string };
};

/** Run everything in `dir` and attest it about `subject` for the goals given. */
export async function run(dir: string, subject: Hash, goals: Goal[], runner: Signer): Promise<Run> {
  const sh = (cmd: string, args: string[]) => {
    const r = spawnSync(cmd, args, { cwd: dir, encoding: "utf8", env: process.env, maxBuffer: 64 * 1024 * 1024 });
    return { ok: r.status === 0, text: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
  };

  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Record<string, unknown>;
  const scripts = (pkg["scripts"] ?? {}) as Record<string, string>;
  if (pkg["devDependencies"] || pkg["dependencies"]) sh("npm", ["install", "--silent", "--no-audit", "--no-fund"]);

  // --strict here, not the package's config, so the package cannot relax it.
  const tc = sh("npx", ["tsc", "--noEmit", "--strict", ...(existsSync(join(dir, "tsconfig.json")) ? ["-p", "."] : [])]);
  const typecheck = { ok: tc.ok, errors: tc.ok ? 0 : Math.max(1, (tc.text.match(/error TS\d+/g) ?? []).length) };

  const t = sh("npm", ["test", "--silent"]);
  const tags = readTags(t.text, goals);
  const tests = { ...parseTests(t.text, t.ok), mistagged: tags.mistagged };

  const build = scripts["build"] ? sh("npm", ["run", "build", "--silent"]) : { ok: false, text: "no build script" };
  const publish = published(dir, pkg);
  const surface = { bin: bins(pkg), imports: build.ok && publish.entry ? imports(dirname(join(dir, publish.entry))) : [] };
  const exports = build.ok && publish.entry ? await listExports(join(dir, publish.entry)) : { names: [], methods: [] };

  const demonstratedGoals = goals.filter((g) => g.measure?.from === acceptanceInput(g.id));
  const inputs: Attestation[] = [
    attest(runner, { name: "artifact:package", subject, content: pkg }),
    attest(runner, { name: "artifact:typecheck", subject, content: typecheck }),
    attest(runner, { name: "artifact:tests", subject, content: tests }),
    attest(runner, { name: "artifact:publish", subject, content: publish }),
    attest(runner, { name: "artifact:surface", subject, content: surface }),
    attest(runner, { name: "artifact:exports", subject, content: exports }),
    // Each goal that holds on its entries reads which of them passing tests name.
    ...demonstratedGoals.map((g) => attest(runner, { name: acceptanceInput(g.id), subject, content: { demonstrated: tags.demonstrated.get(g.id) ?? [] } })),
  ];

  return {
    inputs,
    mistagged: tags.mistagged,
    undemonstrated: demonstratedGoals.flatMap((g) =>
      Object.keys(g.acceptance).filter((e) => !(tags.demonstrated.get(g.id) ?? []).includes(e)).map((e) => `${g.id}#${e}`),
    ),
    artifacts: { typecheck, tests, publish, surface, exports },
    tail: { typecheck: tail(tc.text), tests: tail(t.text), build: tail(build.text) },
  };
}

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
 * Which acceptance entries passing tests demonstrate, by goal. A test names
 * the one entry it demonstrates as goal#entry in its title. Reads node:test's
 * spec reporter (✔/✖) and vitest or jest (✓/✗). A title naming several
 * entries, or one that does not exist, demonstrates nothing and is reported;
 * an entry a failing test names is not demonstrated by a passing one.
 */
function readTags(text: string, goals: Goal[]): { demonstrated: Map<string, string[]>; mistagged: string[] } {
  const passed = new Set<string>();
  const failed = new Set<string>();
  const mistagged = new Set<string>();
  for (const line of text.split("\n")) {
    const mark = /^\s*([✔✓✖✗×])\s+(.*)$/.exec(line);
    if (!mark) continue;
    const tags = [...mark[2]!.matchAll(/([a-z0-9][a-z0-9._-]*)#([a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[0]);
    if (!tags.length) continue;
    const title = mark[2]!.replace(/\s*\(\d+(\.\d+)?ms\)$/, "");
    if (tags.length > 1) {
      mistagged.add(`${title}: names ${tags.length} entries`);
      continue;
    }
    const [goal, entry] = tags[0]!.split("#") as [string, string];
    const g = goals.find((x) => x.id === goal);
    if (!g || !Object.hasOwn(g.acceptance, entry)) {
      mistagged.add(`${title}: ${tags[0]} is no acceptance entry`);
      continue;
    }
    (/[✔✓]/.test(mark[1]!) ? passed : failed).add(tags[0]!);
  }
  const demonstrated = new Map<string, string[]>();
  for (const tag of passed) {
    if (failed.has(tag)) continue;
    const [goal, entry] = tag.split("#") as [string, string];
    demonstrated.set(goal, [...(demonstrated.get(goal) ?? []), entry]);
  }
  return { demonstrated, mistagged: [...mistagged].sort() };
}

/** The entry point and type declarations package.json names, and whether the build wrote them. */
function published(dir: string, p: Record<string, unknown>) {
  const exp = p["exports"] as Record<string, unknown> | string | undefined;
  const root = (typeof exp === "object" && exp !== null && "." in exp ? exp["."] : exp) as Record<string, unknown> | string | undefined;
  const pick = (...keys: string[]) => {
    if (typeof root === "string") return keys.includes("import") ? root : null;
    for (const k of keys) if (typeof root?.[k] === "string") return root[k] as string;
    return null;
  };
  const entry = pick("import", "default") ?? (typeof p["main"] === "string" ? (p["main"] as string) : null);
  const types = pick("types") ?? (typeof p["types"] === "string" ? (p["types"] as string) : null);
  return {
    package: { name: p["name"], type: p["type"], license: p["license"] },
    entry,
    types,
    built: { entry: !!entry && existsSync(join(dir, entry)), types: !!types && existsSync(join(dir, types)) },
  };
}

/** The programs package.json would install. */
function bins(p: Record<string, unknown>): string[] {
  const bin = p["bin"];
  if (typeof bin === "string") return [String(p["name"] ?? bin)];
  return bin && typeof bin === "object" ? Object.keys(bin) : [];
}

/** Every Node built-in the built JavaScript imports, as node:<name>. */
function imports(dir: string): string[] {
  const found = new Set<string>();
  for (const file of walk(dir, (n) => /\.[cm]?js$/.test(n))) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)) {
      const spec = m[1]!;
      const bare = spec.replace(/^node:/, "");
      if (spec.startsWith("node:") || builtinModules.includes(bare)) found.add(`node:${bare}`);
    }
  }
  return [...found].sort();
}

/**
 * Top-level export names, plus every member name declared in the package's
 * type declarations: read, check and submit may live on an engine object,
 * whether it comes from a class or a factory.
 */
async function listExports(entry: string): Promise<{ names: string[]; methods: string[] }> {
  const mod = (await import(pathToFileURL(entry).href)) as Record<string, unknown>;
  const methods = new Set<string>();
  for (const file of walk(dirname(entry), (n) => n.endsWith(".d.ts"))) {
    for (const m of readFileSync(file, "utf8").matchAll(/^\s+(?:readonly\s+)?([A-Za-z_]\w*)\??\s*(?:\(|:\s*\()/gm)) methods.add(m[1]!);
  }
  return { names: Object.keys(mod).sort(), methods: [...methods].sort() };
}

function walk(dir: string, keep: (name: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walk(full, keep);
    return keep(name) ? [full] : [];
  });
}

function tail(text: string, lines = 15): string {
  return text.trim().split("\n").slice(-lines).join("\n");
}
