import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { goal } from "@agrestic/engine";
import { readTags } from "./runner.ts";

const goals = [goal({
  id: "sample",
  statement: "Trace collective test evidence",
  owner: "op:owner",
  nextReview: { at: "2026-12-01T00:00:00Z" },
  acceptance: { first: "First behavior", second: "Second behavior" },
})];

describe("test evidence attribution", () => {
  it("credits multiple entries from one passing test and shared entries across tests", () => {
    const result = readTags("✔ combined [sample#first] [sample#second]\n✔ another aspect [sample#first]", goals);
    assert.deepEqual(result.mistagged, []);
    assert.deepEqual(result.demonstrated.get("sample"), ["first", "second"]);
  });

  it("a failed reference overrides a passing reference without removing other entries", () => {
    const result = readTags("✔ combined [sample#first] [sample#second]\n✖ boundary [sample#first]", goals);
    assert.deepEqual(result.demonstrated.get("sample"), ["second"]);
    assert.deepEqual(result.mistagged, []);
  });

  it("reports unknown entries even when a title also names a valid entry", () => {
    const result = readTags("✔ case [sample#first] [sample#absent] [missing#first]", goals);
    assert.deepEqual(result.demonstrated.get("sample"), ["first"]);
    assert.equal(result.mistagged.length, 2);
    assert.ok(result.mistagged.some((fault) => fault.includes("sample#absent")));
    assert.ok(result.mistagged.some((fault) => fault.includes("missing#first")));
  });

  it("allows untagged helpers and deduplicates repeated references", () => {
    const result = readTags("✔ supporting check\n✔ case [sample#first] [sample#first]", goals);
    assert.deepEqual(result.demonstrated.get("sample"), ["first"]);
    assert.deepEqual(result.mistagged, []);
  });
});
