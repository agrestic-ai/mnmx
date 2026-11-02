/**
 * Every Agrestic goal has one owner and is looked at monthly, so each goal
 * file states only what is its own.
 */
import { goal as base } from "@agrestic/engine";

export { demonstrated } from "@agrestic/engine";

export const goal = base.with({ owner: "op:kyle", nextReview: { at: "2026-12-01T00:00:00.000Z" } });
