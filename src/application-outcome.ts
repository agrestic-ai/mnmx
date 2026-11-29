import {recordHash, type Record as Decision} from "./record.ts";

export type ApplicationEvent = {
  id: string; status: string; at: string; terminal?: boolean;
  identifiers?: { [key:string]: string }; measurements?: { [key:string]: number };
  evidence?: string;
};

export function applicationOutcome(record: Decision, events: ApplicationEvent[]) {
  const ids = new Set<string>();
  if (!Array.isArray(events)) throw Error("Application outcome must return an array of events");
  for (const e of events) {
    if (!e || typeof e.id !== "string" || !e.id.trim() || ids.has(e.id) || typeof e.status !== "string" || !e.status.trim() ||
        typeof e.at !== "string" || !Number.isFinite(Date.parse(e.at)) ||
        (e.terminal !== undefined && typeof e.terminal !== "boolean") ||
        (e.evidence !== undefined && typeof e.evidence !== "string")) throw Error("Invalid or duplicate application event");
    for (const [data, type] of [[e.identifiers,"string"], [e.measurements,"number"]] as const) {
      if (data !== undefined && (!data || typeof data !== "object" || Array.isArray(data) ||
          Object.values(data).some(v => typeof v !== type || (typeof v === "number" && !Number.isFinite(v))))) throw Error("Invalid application event data");
    }
    ids.add(e.id);
  }
  const ordered = [...events].sort((a,b) => Date.parse(a.at) - Date.parse(b.at));
  return {decisionId:recordHash(record), decision:record, events:ordered, status:ordered.at(-1)?.status ?? "pending",
    terminal:ordered.at(-1)?.terminal === true};
}
