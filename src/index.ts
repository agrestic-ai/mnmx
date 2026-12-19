/**
 * @mnmx/engine — goals, evidence, history, and one write path.
 *
 * Read docs/design.md first. The modules unfold in the same order it does:
 * goal → graph → resolve/lock → inputs → measure → record → store → claim →
 * submit → read → series → signals → judge → engine.
 */
export { Engine, ChainError, type EngineOptions } from "./engine.ts";

export {
  goal,
  agent,
  approval,
  measure,
  demonstrated,
  acceptanceInput,
  measureId,
  measureKey,
  facets,
  describe,
  describeBound,
  isThreshold,
  isChoice,
  isJudgment,
  needsReview,
  GoalError,
  type Goal,
  type GoalSpec,
  type GoalDefaults,
  type DefaultedSpec,
  type GoalId,
  type Measure,
  type MeasureSpec,
  type QuantitySpec,
  type CheckSpec,
  type ApprovalSpec,
  type DemonstratedSpec,
  type HoldFor,
  type TargetFor,
  type MeasureId,
  type MeasureKey,
  type Quantity,
  type Check,
  type Approval,
  type Bound,
  type Threshold,
  type Choice,
  type Required,
  type Lifecycle,
  type Review,
  type Judge,
  type Criteria,
  type Facet,
  type Verdict,
} from "./goal.ts";
export { GoalGraph } from "./graph.ts";
export { type DependencyStatus, type DependencyReadiness } from "./dependencies.ts";
export { resolve, loosenings, serializeObligation, ResolutionError, type Resolution, type Obligation, type Conflict, type SerializedObligation } from "./resolve.ts";
export { lockfile, readLockfile, writeLockfile, changed, LOCKFILE, type Lockfile } from "./lock.ts";
export { attest, attestationId, Inputs, type Attestation, type InputProblem } from "./inputs.ts";
export { evaluate, evaluateAll, overall, failing, explain, type Result } from "./measure.ts";
export { recordHash, sign, verify, verifyChain, landed, type Record, type Unsigned, type RecordKind, type Override, type Expectation, type Claim, type Judgment } from "./record.ts";
export { ed25519Signer, KeyRing, isPerson, accountable, type Signer, type Verify, type Trust, type Actor } from "./signing.ts";
export { type Store, type Write, type ClaimBody, type ClaimLock, Contention, MergeConflict } from "./store/store.ts";
export { MemoryStore, type Files, type Patch } from "./store/memory.ts";
export { GitStore, GitError, type GitStoreOptions } from "./store/git.ts";
export { queueScope, type QueueItem, type ClaimNextRequest, type ClaimNextResult, type ClaimRequest, type CheckpointRequest, type ReleaseRequest, type Claimed, type Held } from "./claim.ts";
export { openOverrides, expiredOverrides, type Submission, type Preview, type Outcome, type Landed, type Rejected, type Observation } from "./submit.ts";
export { isDue, nextReview, type View, type Certification, type Due } from "./read.ts";
export { series, trajectory, velocity, gap, forecast, noiseBand, ratchet, directionOf, type Point, type SeriesOptions, type Direction, type Velocity, type Proposal } from "./series.ts";
export { median, movingMedian, theilSen, type Fit } from "./stats.ts";
export { type Signals, type Rollup } from "./signals.ts";
export { reviewProgress, type ProgressInput, type ProgressAttempt, type ProgressReview } from "./progress.ts";
export { judgeIdentity, agreement, type JudgmentRequest, type Agreement } from "./judge.ts";
export { canonical, hashOf, sha256, type Hash } from "./hash.ts";

export { resolveContext, ContextResolutionError, type GoalContext, type ContextRef, type ScopedPriority, type PriorityGroup, type ContextGrant, type ContextAdjustment, type ResolvedGoalContext, type ResolvedGroup, type PriorityIntent } from "./goal-context.ts";

export {explainCriteria, type JobMetadata, type Applicability} from "./applicability.ts";
export {applicationOutcome, type ApplicationEvent} from "./application-outcome.ts";
export { outcomeHistory, type OutcomeSeries, type OutcomeSample } from "./outcomes.ts";
