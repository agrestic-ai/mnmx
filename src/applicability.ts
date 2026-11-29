/** All fields in one criterion's rule must match the job's exact string metadata. */
export type JobMetadata = { [field: string]: string };
export type Applicability = { [entry: string]: JobMetadata };

export function explainCriteria(goal: {id: string; acceptance: JobMetadata; applicability?: Applicability}, job: JobMetadata) {
  if (!job || typeof job !== "object" || Array.isArray(job) || Object.values(job).some(v => typeof v !== "string")) {
    throw Error("Expected job metadata with string values");
  }
  return Object.entries(goal.acceptance).map(([entry, statement]) => {
    const rule = Object.hasOwn(goal.applicability ?? {}, entry) ? goal.applicability![entry]! : {};
    const mismatches = Object.keys(rule).filter(key => !Object.hasOwn(job, key) || job[key] !== rule[key]);
    return {id: goal.id + "#" + entry, statement, rule, included: mismatches.length === 0, mismatches};
  });
}
