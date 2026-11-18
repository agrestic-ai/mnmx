/**
 * Every Agrestic goal has one owner and one shared review date, so each goal
 * file states only what is its own. Moving the date is a change to this file.
 */
import { goal as base } from "@agrestic/engine";
import { demonstratedGoal as standardDemonstratedGoal } from "@agrestic/engine/stdlib";

export { demonstrated } from "@agrestic/engine";

export const goal = base.with({ owner: "op:kyle", nextReview: { at: "2026-12-01T00:00:00.000Z" } });

export const demonstratedGoal = (spec: Parameters<typeof standardDemonstratedGoal>[0]) => goal(standardDemonstratedGoal(spec));
