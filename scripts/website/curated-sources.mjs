import { scopedPriorities } from "./catalog-goals.mjs";

function strings(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every(v => typeof v === "string")) throw Error("Expected a list of IDs.");
  return value;
}
function normalize(key, data) {
  const bundle = Array.isArray(data) ? { version: 1, goals: data } : data;
  if (bundle?.version !== 1 || !Array.isArray(bundle.goals)) throw Error("Expected a version 1 goal bundle.");
  const seen = new Set();
  const goals = bundle.goals.map(g => {
    if (typeof g?.id !== "string" || !g.id.trim() || seen.has(g.id) ||
        typeof g.statement !== "string" || !g.statement.trim()) throw Error("Each goal needs a unique ID and a statement.");
    seen.add(g.id);
    const acceptance = g.acceptance ?? {};
    if (typeof acceptance !== "object" || Array.isArray(acceptance) ||
        Object.values(acceptance).some(v => typeof v !== "string")) throw Error("Invalid acceptance entries.");
    return { id: g.id, priorities: scopedPriorities(g), statement: g.statement, acceptance, serves: strings(g.serves), dependsOn: strings(g.dependsOn),
      parent: typeof g.context?.parent === "string" ? g.context.parent : undefined };
  });
  if (bundle.projectGoal !== undefined && !seen.has(bundle.projectGoal)) throw Error("Unknown projectGoal ID.");
  return { key, projectGoal: bundle.projectGoal, name: typeof bundle.name === "string" && bundle.name.trim() ? bundle.name : key,
    summary: typeof bundle.summary === "string" && bundle.summary.trim() ? bundle.summary.trim() : undefined,
    goals };
}

async function readBundle(key, request) {
  const github = key.toLowerCase().startsWith("github:");
  const name = key.slice(key.indexOf(":") + 1);
  const base = github ? "https://api.github.com/repos/" + name + "/contents/" : "https://unpkg.com/" + name + "@latest/";
  const options = { credentials: "omit", cache: "no-cache", signal: AbortSignal.timeout(12000) };
  if (github) options.headers = { Accept: "application/vnd.github.raw+json" };
  for (const file of ["mnmx-goals.json", "goals/goals.json"]) {
    const response = await request(base + file, options);
    if (response.status === 404) continue;
    if (!response.ok) throw Error("Source returned HTTP " + response.status + ".");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "", bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 1024 * 1024) {
        await reader.cancel();
        throw Error("Bundle exceeds 1 MiB.");
      }
      text += decoder.decode(value, { stream: true });
    }
    return normalize(key, JSON.parse(text + decoder.decode()));
  }
  throw Error("No public goal bundle found.");
}

// Only maintainers select projects. Upstream manifests may describe other
// sources, but those declarations do not expand this catalog.
export async function loadCuratedProjects(sources, request = fetch) {
  if (!Array.isArray(sources)) throw Error("Expected a list of curated source IDs.");
  const seen = new Set();
  for (const key of sources) {
    if (typeof key !== "string" || !/^(github:[a-z0-9][a-z0-9-]*\/[a-z0-9_][a-z0-9_.-]*|npm:(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)$/i.test(key)) {
      throw Error("Expected github:owner/repo or npm:package.");
    }
    if (seen.has(key.toLowerCase())) throw Error("Duplicate curated source: " + key);
    seen.add(key.toLowerCase());
  }
  return Promise.all(sources.map(async key => {
    try { return await readBundle(key, request); }
    catch (cause) { throw Error("Could not refresh " + key, { cause }); }
  }));
}
