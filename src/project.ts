import {existsSync, linkSync, mkdirSync, readFileSync, readdirSync, realpathSync, unlinkSync, writeFileSync} from "node:fs";
import {dirname, isAbsolute, join, relative, resolve, sep} from "node:path";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {hashOf} from "./hash.ts";
import {queueScope, type QueueItem} from "./claim.ts";
import {goal, type GoalSpec} from "./goal.ts";
import {GoalGraph} from "./graph.ts";
import {dependencyReadiness} from "./dependencies.ts";
import {firstCommit, ensurePilot, localPilotState, queueWriter} from "./pilot.ts";

export const loopConfig = "mnmx/loop.json";
export const queueGoal = "project.queue";

const starter = [
  {id:"project.behavior", statement:"A user can complete the project's primary documented workflow.",
    critique:"Trace the primary documented workflow through implementation and tests. Which concrete gap affects a user?",
    acceptance:{"ordinary-use":"The documented ordinary-use path produces its promised result."}},
  {id:"project.verification", statement:"The project's checks catch a regression in its primary workflow.",
    critique:"Trace a representative regression through the existing verification. Which behavior lacks a meaningful check?",
    acceptance:{"regression":"An executable check distinguishes working behavior from a representative regression."}},
].map(spec => ({...spec, owner:"role:maintainer", nextReview:{on:"next project review"}}));

export function createStarterFile(path: string, text: string) {
  const temporary = join(dirname(path), ".mnmx-init-"+randomUUID());
  writeFileSync(temporary,text,{flag:"wx"});
  try {
    linkSync(temporary,path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    return false;
  } finally {
    unlinkSync(temporary);
  }
}

function inside(project: string, path: string) {
  const rel = relative(project, path);
  if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) throw Error("Loop configuration and goals must be inside the project");
  return path;
}

export function projectSettings(directory: string) {
  const project = realpathSync(directory);
  const configPath = inside(project, realpathSync(join(project, loopConfig)));
  const configText = readFileSync(configPath, "utf8");
  const config = JSON.parse(configText);
  if (config.version !== 1 || typeof config.bundle !== "string" || !config.bundle) throw Error("Expected version 1 and a goal bundle in mnmx/loop.json");
  const goalsPath = inside(project, realpathSync(resolve(dirname(configPath), config.bundle, "goals.json")));
  const goalsText = readFileSync(goalsPath, "utf8");
  const specs: GoalSpec[] = JSON.parse(goalsText);
  if (!Array.isArray(specs) || !specs.length) throw Error("Expected a nonempty goals.json array");
  const goals = specs.map(spec => goal({...spec, critique:spec.critique ?? "What evidence verifies this goal, and what material gap remains?"}));
  if (goals.some(g => g.id === queueGoal)) throw Error("project.queue is reserved for loop ownership");
  const graph = new GoalGraph(goals);
  const entries: (QueueItem & {goal:string})[] = config.items ?? goals.map(g => ({id:g.id, goal:g.id, expects:g.statement}));
  if (!Array.isArray(entries)) throw Error("loop items must be an ordered array");
  // Keep explicit ordering and the default goal items. Feedback work enters through
  // the same dependency, claim, and completion checks as a configured item.
  const workDirectory = feedbackWorkDirectory(project);
  const localWork = join(project, ".mnmx", "feedback", "work-items");
  const queued = new Map<string, FeedbackWorkItem>();
  for (const directory of new Set([localWork, workDirectory])) {
    if (!existsSync(directory)) continue;
    for (const name of readdirSync(directory).filter(name => /^[a-f0-9]{64}\.json$/.test(name)).sort()) {
      const item: FeedbackWorkItem = JSON.parse(readFileSync(join(directory, name), "utf8"));
      if (goals.some(g => g.id === item.goal)) queued.set(item.id, item);
    }
  }
  const seen = new Set<string>();
  const items = [...entries, ...queued.values()].filter(item => {
    queueScope(item.id);
    if (seen.has(item.id) || typeof item.expects !== "string" || !item.expects.trim()) throw Error("Duplicate ID or missing outcome for loop item " + item.id);
    seen.add(item.id);
    const g = graph.get(item.goal);
    return g.state === "active" && dependencyReadiness(graph, g.id).satisfied;
  });
  const mode = config.queueMode ?? "parallel";
  if (mode !== "parallel" && mode !== "ordered") throw Error("queueMode must be parallel or ordered");
  return {config, configPath, goalsPath, goals, items, mode, configText, goalsText};
}

function queueState(project: string, state = localPilotState(project)) {
  const prefix = execFileSync("git", ["-C",project,"rev-parse","--show-prefix"], {encoding:"utf8"}).trimEnd();
  return prefix ? join(state,"projects",hashOf(prefix)) : state;
}

type FeedbackWorkItem = QueueItem & {goal:string; feedbackId:string; observedVersion:string; reviewedVersion:string};

function feedbackWorkDirectory(project: string) {
  try { return queueState(project, join(dirname(localPilotState(project)), "mnmx-feedback-work")); }
  catch (error) {
    if (!String((error as {stderr?:string}).stderr).includes("not a git repository")) throw error;
    return join(project, ".mnmx", "feedback", "work-items");
  }
}

export function enqueueFeedbackWork(project: string, work: Omit<FeedbackWorkItem, "id">) {
  if (!/^[a-f0-9]{64}$/.test(work.feedbackId) || ![work.goal, work.expects, work.observedVersion, work.reviewedVersion].every(v => typeof v === "string" && v.trim())) {
    throw Error("Feedback work needs a submission ID, goal, expected outcome and versions");
  }
  const key = hashOf([work.feedbackId, work.goal]);
  const item = {...work, id:"feedback/" + key};
  const directory = feedbackWorkDirectory(project);
  const path = join(directory, key + ".json");
  if (!existsSync(path) && existsSync(join(project, loopConfig))) {
    const settings = projectSettings(project);
    if (!settings.goals.some(g => g.id === work.goal && g.state === "active")) {
      throw Error("Feedback work requires an active goal in the receiving project queue: " + work.goal);
    }
    if (settings.config.items?.some((entry: QueueItem) => entry.id === item.id)) throw Error("Feedback item ID is already configured: " + item.id);
  }
  mkdirSync(directory, {recursive:true});
  if (createStarterFile(path, JSON.stringify(item, null, 2) + "\n")) return item;
  return JSON.parse(readFileSync(path, "utf8")) as FeedbackWorkItem;
}

function defaultCheck(project: string) {
  const manifest = join(project,"package.json");
  if (!existsSync(manifest)) return {};
  const pkg = JSON.parse(readFileSync(manifest,"utf8"));
  if (typeof pkg.scripts?.test !== "string" || !pkg.scripts.test.trim()) return {};
  const manager = typeof pkg.packageManager === "string" ? pkg.packageManager.split("@")[0] : undefined;
  const runners = [["pnpm-lock.yaml","pnpm"],["yarn.lock","yarn"],["bun.lock","bun"],["bun.lockb","bun"]] as const;
  const runner = manager && ["npm","pnpm","yarn","bun"].includes(manager) ? manager : runners.find(([file]) => existsSync(join(project,file)))?.[1] ?? "npm";
  return {loopCheck:[runner,"test"]};
}

export function initializeGoals(directory: string) {
  const project = realpathSync(directory);
  firstCommit(project, "rerun mnmx init");
  const configPath = join(project, loopConfig);
  if (!existsSync(configPath)) {
    const bundle = existsSync(join(project, "goals/goals.json")) ? "goals" : "mnmx";
    const controls = join(project, "mnmx");
    mkdirSync(controls, {recursive:true});
    inside(project, realpathSync(controls));
    const goalsPath = join(project, bundle, "goals.json");
    if (!existsSync(goalsPath)) createStarterFile(goalsPath, JSON.stringify(starter, null, 2) + "\n");
    createStarterFile(configPath, JSON.stringify({version:1, bundle:bundle === "goals" ? "../goals" : ".", queueMode:"parallel", ...defaultCheck(project)}, null, 2) + "\n");
  }
  const {goalsPath, items} = projectSettings(project);
  const state = queueState(project);
  ensurePilot(state);
  return {goalsPath, configPath, eligible:items.map(item => item.id)};
}

export function projectQueue(directory: string, revision = firstCommit(directory, "start a project loop")) {
  const settings = projectSettings(directory);
  const state = queueState(directory);
  const writer = queueWriter(directory, revision, settings.goals, state);
  return {...writer, state, settings, queue(id: string) {
    if (id !== queueGoal) throw Error("The initialized queue goal is project.queue");
    return {goal:id, items:settings.items, mode:settings.mode, actor:writer.actor, why:"Review the next project goal"};
  }};
}
