import test from "node:test";
import assert from "node:assert/strict";
import { loadCuratedProjects } from "./curated-sources.mjs";

test("refresh reads current goals only from maintainer-selected repos and packages", async () => {
  const selected = ["github:studio/exports", "npm:@studio/quality"];
  const requested = [];
  let goals = [{ id: "export", statement: "Export rows." }];
  const request = async (url, { credentials }) => {
    assert.equal(credentials, "omit");
    requested.push(url);
    if (url.startsWith("https://api.github.com/repos/studio/exports/contents/")) {
      return Response.json({ version: 1, goals, sources: ["github:other/unselected"] });
    }
    if (url === "https://unpkg.com/@studio/quality@latest/mnmx-goals.json") return new Response(null, { status: 404 });
    assert.equal(url, "https://unpkg.com/@studio/quality@latest/goals/goals.json");
    return Response.json([{ id: "quality", statement: "Check shared quality." }]);
  };
  const first = await loadCuratedProjects(selected, request);
  assert.deepEqual(first.map(p => p.key), selected);
  assert.equal(requested.length, 3);
  goals = [{ id: "export", statement: "Export filtered rows." }, { id: "new", statement: "Add headers." }];
  const next = await loadCuratedProjects(selected, request);
  assert.deepEqual(next[0].goals.map(g => g.statement), goals.map(g => g.statement));
  goals = [];
  assert.deepEqual((await loadCuratedProjects(selected, request))[0].goals, []);
  await assert.rejects(loadCuratedProjects(selected, async () => new Response(null, {status: 503})), /Could not refresh/);
});
