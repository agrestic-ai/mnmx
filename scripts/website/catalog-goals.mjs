// Only a priority scoped to this goal belongs directly beneath it in the explorer.
export function scopedPriorities(goal) {
  const ids = new Set();
  for (const group of goal.context?.groups ?? []) {
    for (const entry of group.priorities ?? []) {
      if (entry.scope === goal.id && typeof entry.goal === "string") ids.add(entry.goal);
    }
  }
  return ids.size ? [...ids] : undefined;
}
