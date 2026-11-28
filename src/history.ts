/** Current-state indexes, rebuilt only from verified records, never persisted as authority. */
import type { Goal, Review } from "./goal.ts";
import type { Hash } from "./hash.ts";
import { landed, measured, type Record, type Override } from "./record.ts";

/** Transitions shared by chain indexes and temporary aggregate signal views. */
export class HistoryState {
  open: Array<{ record: Record; override: Override }> = [];
  lastLand: Record | null = null;
  lastMeasured: Record | null = null;
  observedSinceLand = false;

  nextReview(goal: Goal): Review | undefined {
    return this.lastLand?.review && !this.observedSinceLand ? this.lastLand.review : goal.nextReview;
  }

  append(record: Record): void {
    if (landed(record)) {
      this.lastLand = record;
      this.observedSinceLand = false;
    }
    if (record.kind === "observe") this.observedSinceLand = true;
    if (measured(record)) {
      this.lastMeasured = record;
      const passing = new Set(record.results.map((r) => r.goal));
      for (const r of record.results) if (r.verdict !== "pass") passing.delete(r.goal);
      this.open = this.open.filter((o) => o.record.goal !== record.goal || !o.override.holds.every((h) => passing.has(h)));
    }
    if (record.kind === "override" && record.override) this.open.push({ record, override: record.override });
  }
}

export function historyState(records: Record[]): HistoryState {
  const state = new HistoryState();
  for (const record of records) state.append(record);
  return state;
}

export class History extends HistoryState {
  head: Hash | null = null;
  readonly records: Record[] = [];
  readonly outcomes = new Map<string, Record>();
  readonly measuredHeads = new Map<Hash, Record>();
  readonly landers = new Map<Hash, Set<string>>();
  readonly queueCheckpoints = new Map<string, Hash>();
  readonly completedQueueItems = new Set<string>();
  readonly repairs = new Set<string>();

  override append(record: Record): void {
    super.append(record);
    this.records.push(record);
    if ((landed(record) || record.kind === "reject") && !this.outcomes.has(record.requestId)) {
      this.outcomes.set(record.requestId, record);
    }
    if (record.kind === "checkpoint" && record.queueItem && record.head) this.queueCheckpoints.set(record.queueItem, record.head);
    if (landed(record) && record.queueItem) this.completedQueueItems.add(record.queueItem);
    if (landed(record) && record.head) {
      const actors = this.landers.get(record.head) ?? new Set<string>();
      actors.add(record.actor);
      this.landers.set(record.head, actors);
    }
    if (measured(record) && record.head) this.measuredHeads.set(record.head, record);
    if (record.override) this.repairs.add(record.override.repair);
  }
}
