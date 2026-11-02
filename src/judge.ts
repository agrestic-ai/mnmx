/**
 * An aspire-goal carries its own judge, versioned with the goal; its identity
 * is the goal's id and commit. The judge is run by a harness or the trusted
 * runner, never by the actor being scored, and its score is a record like any
 * other. Operators record their own judgments; agreement is the judge's feedback.
 */
import type { Hash } from "./hash.ts";
import type { Goal, GoalId } from "./goal.ts";
import type { Record } from "./record.ts";
import { accountable, isPerson, type Actor, type Signer } from "./signing.ts";
import type { Context } from "./context.ts";

export const judgeIdentity = (goal: Goal, rev: string): string => `${goal.id}@${rev}`;

export type JudgmentRequest = {
  goal: GoalId;
  requestId: string;
  /** The landed head being judged. */
  subject: Hash;
  score: number;
  actor: Signer;
  onBehalfOf?: Actor;
  /** "<goal>@<rev>" when the goal's judge agent scored; defaults to the person's own id. */
  judge?: string;
  /** The judge record this judgment corroborates or disputes. */
  of?: Hash;
  why: string;
};

export async function judge<C>(ctx: Context<C>, req: JudgmentRequest): Promise<Record> {
  const goal = ctx.graph.get(req.goal, "judge");
  if (!goal.judge) throw new Error(`goal "${goal.id}" has no judge; only aspire-goals are judged`);
  if (!(req.score in goal.judge.scale)) {
    throw new Error(`score ${req.score} is not on the scale ${Object.keys(goal.judge.scale).join(", ")}`);
  }
  const identity = req.judge ?? (isPerson(req.actor.id) ? req.actor.id : undefined);
  if (!identity) throw new Error(`an agent's judgment names its judge identity, e.g. ${judgeIdentity(goal, "<rev>")}`);
  await refuseSelfScoring(ctx, goal, req.subject, req.actor.id);

  const { record } = await ctx.record(
    {
      kind: "judgment",
      requestId: req.requestId,
      goal: goal.id,
      actor: req.actor.id,
      onBehalfOf: accountable(req.actor.id, req.onBehalfOf),
      serves: [goal.id],
      why: req.why,
      inputs: [],
      results: [],
      judgment: { judge: identity, subject: req.subject, score: req.score, ...(req.of ? { of: req.of } : {}) },
    },
    req.actor,
  );
  return record;
}

/** Whoever landed the subject does not score it. */
async function refuseSelfScoring<C>(ctx: Context<C>, goal: Goal, subject: Hash, actor: Actor): Promise<void> {
  const seen = new Set<GoalId>();
  const stack = [goal];
  while (stack.length) {
    const g = stack.pop()!;
    if (seen.has(g.id)) continue;
    seen.add(g.id);
    for (const r of await ctx.store.records(g.id)) {
      if ((r.kind === "land" || r.kind === "override") && r.head === subject && r.actor === actor) {
        throw new Error(`${actor} landed ${subject.slice(0, 12)} and cannot judge it`);
      }
    }
    stack.push(...ctx.graph.servedBy(g.id));
  }
}

export type Agreement = {
  judge: string;
  /** Subjects with both a judge score and at least one operator score. */
  n: number;
  /** Share of operator scores within tolerance of the judge's. */
  withJudge: number | null;
  /** Share of operator pairs within tolerance of each other. Low here means the goal is unclear. */
  amongOperators: number | null;
};

export function agreement(records: Record[], judgeId: string, tolerance = 1): Agreement {
  const judged = new Map<Hash, number>();
  const operators = new Map<Hash, number[]>();
  for (const r of records) {
    if (r.kind !== "judgment" || !r.judgment) continue;
    const { judge: who, subject, score } = r.judgment;
    if (who === judgeId) judged.set(subject, score);
    else if (isPerson(who)) operators.set(subject, [...(operators.get(subject) ?? []), score]);
  }
  let pairs = 0;
  let agree = 0;
  let opPairs = 0;
  let opAgree = 0;
  let n = 0;
  for (const [subject, judgeScore] of judged) {
    const scores = operators.get(subject);
    if (!scores) continue;
    n++;
    for (const s of scores) {
      pairs++;
      if (Math.abs(s - judgeScore) <= tolerance) agree++;
    }
  }
  for (const scores of operators.values()) {
    for (let i = 0; i < scores.length; i++) {
      for (let j = i + 1; j < scores.length; j++) {
        opPairs++;
        if (Math.abs(scores[i]! - scores[j]!) <= tolerance) opAgree++;
      }
    }
  }
  return { judge: judgeId, n, withJudge: pairs ? agree / pairs : null, amongOperators: opPairs ? opAgree / opPairs : null };
}
