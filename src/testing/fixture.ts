/**
 * The design's one real chain, base → TypeScript style → one service, with the
 * actors around it. Tests read it; nothing here ships.
 */
import { Engine } from "../engine.ts";
import { agent, goal, type Goal } from "../goal.ts";
import { attest, type Attestation } from "../inputs.ts";
import { ed25519Signer, KeyRing, type Signer } from "../signing.ts";
import { MemoryStore, type Patch } from "../store/memory.ts";
import type { Hash } from "../hash.ts";

export function actors() {
  const keys = new KeyRing();
  const make = (id: string): Signer => {
    const { signer, publicKey } = ed25519Signer(id);
    keys.add(id, publicKey);
    return signer;
  };
  return {
    keys,
    engine: make("engine:test"),
    ana: make("op:ana"),
    bo: make("op:bo"),
    builder: make("agent:builder@model/prompt"),
    runner: make("runner:ci"),
    judgeRunner: make("runner:judge"),
  };
}

export function clock(start = "2026-11-01T00:00:00.000Z") {
  let t = new Date(start);
  return {
    now: () => t,
    tick(hours: number) {
      t = new Date(t.getTime() + hours * 3_600_000);
    },
  };
}

export const COVERAGE = { from: "artifact:coverage.changed", version: 2, unit: "%", value: (c: { lines: number }) => c.lines };
export const LICENSES = {
  from: "artifact:licenses",
  version: 1,
  check: (found: string[], allowed: string[]) => {
    const bad = found.filter((l) => !allowed.includes(l));
    return bad.length ? { pass: false, reason: `disallowed licenses: ${bad.join(", ")}` } : true;
  },
};

const review = { nextReview: { at: "2026-12-01T00:00:00.000Z" } };

export function chain(overrides: { coverageMin?: number; workspace?: string } = {}): Goal[] {
  return [
    goal({
      id: "tests.trustworthy",
      statement: "A passing test run means the change works.",
      owner: "team:quality",
      judge: agent({ id: "test-reviewer", model: "judge-model-2026-10", prompt: "./judges/review.md" }),
      criteria: { prompt: "./judges/tests-trustworthy.md", scale: { 1: "Theatre", 3: "Covers the happy path", 5: "Would catch the regression" } },
      ...review,
    }),
    goal({
      id: "base",
      statement: "Only approved licenses ship.",
      owner: "team:platform",
      hold: { choice: ["MIT", "Apache-2.0"] },
      measure: LICENSES,
      ...review,
    }),
    goal({
      id: "ts-style",
      statement: "TypeScript services keep their changed code covered.",
      owner: "team:platform",
      governedBy: ["base"],
      hold: { min: 80 },
      measure: COVERAGE,
      ...review,
    }),
    goal({
      id: "coverage",
      statement: "Changed code is covered by tests.",
      owner: "team:checkout",
      serves: ["tests.trustworthy"],
      governedBy: ["ts-style"],
      hold: { min: overrides.coverageMin ?? 85 },
      target: 95,
      measure: COVERAGE,
      ...review,
    }),
    goal({
      id: "checkout",
      statement: "The checkout service ships.",
      owner: "op:ana",
      serves: ["coverage"],
      governedBy: ["coverage"],
      workspace: overrides.workspace ?? "checkout",
      ...review,
    }),
  ];
}

export function evidence(runner: Signer, subject: Hash, coverage: number, licenses: string[] = ["MIT"]): Attestation[] {
  return [
    attest(runner, { name: COVERAGE.from, subject, content: { lines: coverage } }),
    attest(runner, { name: LICENSES.from, subject, content: licenses }),
  ];
}

/** An engine over a memory store with the chain above and a seeded checkout. */
export function rig(goals: Goal[] = chain()) {
  const who = actors();
  const time = clock();
  const store = new MemoryStore();
  const base = store.seed("checkout", { "src/index.ts": "export const v = 1;\n" });
  const engine = new Engine<Patch>({ goals, store, signer: who.engine, trust: who.keys, now: time.now });
  return { who, time, store, base, engine };
}
