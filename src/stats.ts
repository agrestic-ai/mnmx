/**
 * A helper for series: the few statistics it needs, chosen to be robust, so a
 * single lucky run moves nothing. Theil–Sen gives a slope the outliers cannot
 * drag, with a distribution-free confidence interval (Sen, 1968). What a slope
 * or an interval means for a goal is series' business, not this module's.
 */
export function median(values: number[]): number {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Trailing moving median: each point summarizes the window ending at it. */
export function movingMedian(values: number[], window: number): number[] {
  return values.map((_, i) => median(values.slice(Math.max(0, i - window + 1), i + 1)));
}

export type Fit = {
  slope: number;
  /** Confidence interval on the slope. */
  ci: [number, number];
  n: number;
};

export function theilSen(points: Array<{ x: number; y: number }>, z = 1.96): Fit | null {
  const n = points.length;
  if (n < 3) return null;
  const slopes: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = points[j]!.x - points[i]!.x;
      if (dx !== 0) slopes.push((points[j]!.y - points[i]!.y) / dx);
    }
  }
  if (!slopes.length) return null;
  slopes.sort((a, b) => a - b);
  const slope = median(slopes);
  const N = slopes.length;
  const c = z * Math.sqrt((n * (n - 1) * (2 * n + 5)) / 18);
  const lo = slopes[Math.max(0, Math.floor((N - c) / 2))]!;
  const hi = slopes[Math.min(N - 1, Math.ceil((N + c) / 2))]!;
  return { slope, ci: [lo, hi], n };
}
