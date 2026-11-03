/**
 * Reusable judges evaluate a project revision against a goal's own criteria.
 * Harnesses run them; the engine validates and records scores. Operators record
 * independent judgments, and agreement is feedback scoped to each goal/subject.
 */
import { short, type Hash } from "./hash.ts";
import type { Goal, GoalId, Judge } from "./goal.ts";
import { landed, type Record } from "./record.ts";
import { accountable, isPerson, type Actor, type Signer } from "./signing.ts";
import type { Context } from "./context.ts";

/** A judge's identity is "<judge-id>@<definition-rev>": a score is never pooled across two revisions. */
export function judgeIdentity(judge: Judge, rev: string): string {
  if (!isRevision(rev)) throw new Error("a judge identity needs a definition revision");
  return `${judge.id}@${rev}`;
}

const isRevision = (rev: string): boolean => !!rev.trim() && !rev.includes("@");

/** The judge an identity names, when it names one with a revision; an operator's own id names none. */
function judgeOf(identity: string): string | null {
  const at = identity.indexOf("@");
  return at > 0 && isRevision(identity.slice(at + 1)) ? identity.slice(0, at) : null;
}

export type JudgmentRequest = {
  goal: GoalId;
  requestId: string;
  /** The landed head being judged. */
  subject: Hash;
  score: number;
  actor: Signer;
  onBehalfOf?: Actor;
  /** "<judge-id>@<definition-rev>" when the shared judge scored; defaults to the person's own id. */
  judge?: string;
  /** The judge record this judgment corroborates or disputes. */
  of?: Hash;
  why: string;
};

export async function judge<C>(ctx: Context<C>, req: JudgmentRequest): Promise<Record> {
  const goal = ctx.graph.get(req.goal, "judge");
  if (!goal.judge) throw new Error(`goal "${goal.id}" has no judge; only aspire-goals are judged`);
  if (!Number.isFinite(req.score) || !Object.hasOwn(goal.criteria!.scale, req.score)) {
    throw new Error(`score ${req.score} is not on the scale ${Object.keys(goal.criteria!.scale).join(", ")}`);
  }
  const identity = req.judge ?? (isPerson(req.actor.id) ? req.actor.id : undefined);
  if (!identity) throw new Error(`an agent's judgment names its judge identity, e.g. ${judgeIdentity(goal.judge, "<rev>")}`);
  if ((identity !== req.actor.id || !isPerson(req.actor.id)) && judgeOf(identity) !== goal.judge.id) {
    throw new Error(`judgment must name the goal's judge ${goal.judge.id} and its definition revision`);
  }
  const onBehalfOf = accountable(req.actor.id, req.onBehalfOf, ctx.trust);
  await refuseSelfScoring(ctx, goal, req.subject, req.actor.id);

  return ctx.record({
    body: {
      kind: "judgment",
      requestId: req.requestId,
      goal: goal.id,
      actor: req.actor.id,
      onBehalfOf,
      serves: [goal.id],
      why: req.why,
      inputs: [],
      results: [],
      judgment: {
        judge: identity,
        subject: req.subject,
        score: req.score,
        against: { statement: goal.statement, acceptance: { ...goal.acceptance }, criteria: goal.criteria! },
        ...(req.of ? { of: req.of } : {}),
      },
    },
    actor: req.actor,
  });
}

/** Whoever landed the subject does not score it. */
async function refuseSelfScoring<C>(ctx: Context<C>, goal: Goal, subject: Hash, actor: Actor): Promise<void> {
  for (const g of [goal, ...ctx.graph.below(goal.id)]) {
    for (const r of await ctx.records(g.id)) {
      if (landed(r) && r.head === subject && r.actor === actor) {
        throw new Error(`${actor} landed ${short(subject)} and cannot judge it`);
      }
    }
  }
}

export type Agreement = {
  judge: string;
  /** Goal/subject pairs with both a judge score and at least one operator score. */
  n: number;
  /** Share of operator scores within tolerance of the judge's. */
  withJudge: number | null;
  /** Share of operator pairs within tolerance of each other. Low here means the goal is unclear. */
  amongOperators: number | null;
};

export function agreement(records: Record[], judgeId: string, tolerance = 1): Agreement {
  const judged = new Map<string, number>();
  const operators = new Map<string, number[]>();
  for (const r of records) {
    if (r.kind !== "judgment" || !r.judgment) continue;
    const { judge: who, subject, score } = r.judgment;
    const key = JSON.stringify([r.goal, subject]);
    if (who === judgeId) judged.set(key, score);
    else if (isPerson(who)) operators.set(key, [...(operators.get(key) ?? []), score]);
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
