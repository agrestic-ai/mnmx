import {existsSync, linkSync, mkdirSync, readFileSync, readdirSync, realpathSync, unlinkSync, writeFileSync} from "node:fs";
import {dirname, isAbsolute, join, relative, resolve, sep} from "node:path";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {hashOf} from "./hash.ts";
import {queueScope, type QueueItem} from "./claim.ts";
import {goal, type GoalSpec} from "./goal.ts";
import {landed} from "./record.ts";
import {dependencyReadiness} from "./dependencies.ts";
import {classifyState, firstCommit, ensurePilot, localPilotState, queueWriter, refuseDamaged, requireState} from "./pilot.ts";
import {mnmxCommand} from "./cli-help.ts";
import {composeProjectGoals} from "./project-hierarchy.ts";

export {composeProjectGoals, type ProjectGoalLayer, type ProjectLineageEntry} from "./project-hierarchy.ts";

export {repairHookGitEnv} from "./store/gitenv.ts";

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

function readControl(project: string, path: string, advice: string) {
  let real, text;
  try {
    real = inside(project, realpathSync(path));
    text = readFileSync(real, "utf8");
  } catch (cause) {
    const code = (cause as NodeJS.ErrnoException).code ?? "";
    if (!["ENOENT", "ENOTDIR", "EISDIR"].includes(code)) throw cause;
    throw Error((code === "EISDIR" ? path + " is a folder, not a file. " : "Cannot find " + path + ". ") + advice, {cause});
  }
  try { return {path:real, text, value:JSON.parse(text)}; }
  catch (cause) { throw Error(path + " is not valid JSON (" + (cause as Error).message + "). " + advice, {cause}); }
}

/** When goals.json is missing, name another file in its folder that can hold the goals. */
export function misnamedGoals(file: string) {
  const folder = dirname(file);
  let names: string[];
  try { names = existsSync(file) ? [] : readdirSync(folder); }
  catch { return ""; } // No such folder, or not a folder: the error that follows names the path.
  const found = names.filter(name => name.endsWith(".json")).find(name => {
    try { return /goal/i.test(name) || readFileSync(join(folder, name), "utf8").trimStart().startsWith("["); }
    catch { return false; }
  });
  return found ? `Found ${found} there. Rename it to goals.json if it holds your goals. ` : "";
}

export function readProjectConfig(directory: string) {
  const project = realpathSync(directory);
  const {path:configPath, text:configText, value:config} = readControl(project, join(project, loopConfig), `It holds the loop settings. If you have none, run ${mnmxCommand} init --goals in the project folder.`);
  if (config?.version !== 1 || typeof config.bundle !== "string" || !config.bundle) throw Error("Expected version 1 and a goal bundle in mnmx/loop.json");
  if (config.parent !== undefined && (typeof config.parent !== "string" || !config.parent.trim() || isAbsolute(config.parent))) {
    throw Error("Project parent must be a relative path to an initialized ancestor project");
  }
  // Existing supervised profiles can also serve as root loop configs. Their
  // application outcome binds a signed decision, independently of project scope.
  const binding = config.parent === undefined && config.outcome && typeof config.outcome === "object" &&
    ["goal", "decisionId", "config"].every(key => typeof config.outcome[key] === "string" && config.outcome[key].trim());
  const outcome: string | undefined = binding ? undefined : config.outcome;
  if (outcome !== undefined && (typeof outcome !== "string" || !outcome.trim())) {
    throw Error("Project outcome must name a local goal");
  }
  return {project, config, configPath, configText, outcome};
}

export function readProjectDefinition(source: string | ReturnType<typeof readProjectConfig>) {
  const definition = typeof source === 'string' ? readProjectConfig(source) : source;
  const {project, config, configPath} = definition;
  const file = resolve(dirname(configPath), config.bundle, "goals.json");
  const advice = misnamedGoals(file) + 'The "bundle" setting in ' + configPath + " names the folder that holds goals.json. A short goals.json that works:\n" + JSON.stringify([starter[0]]);
  const {path:goalsPath, text:goalsText, value} = readControl(project, file, advice);
  if (!Array.isArray(value) || !value.length || value.some(spec => !spec || typeof spec !== "object")) throw Error(file + " must hold a list with at least one goal. " + advice);
  const specs: GoalSpec[] = value;
  const goals = specs.map(spec => goal({...spec, critique:spec.critique ?? "What evidence verifies this goal, and what material gap remains?"}));
  if (goals.some(g => g.id === queueGoal)) throw Error("project.queue is reserved for loop ownership");
  return {...definition, goals, goalsPath, goalsText};
}

export function validateHierarchyControls({project, config, configPath, goalsPath}: Pick<ReturnType<typeof readProjectDefinition>, 'project' | 'config' | 'configPath' | 'goalsPath'>) {
  if (isAbsolute(config.bundle)) throw Error("A project hierarchy needs a relative bundle path that resolves in each worktree: " + project);
  if (configPath !== join(project, loopConfig) || goalsPath !== resolve(dirname(configPath), config.bundle, "goals.json")) {
    throw Error("Project hierarchy controls must use direct paths: " + project);
  }
}

function nestedIn(directory: string, parent: string) {
  const rel = relative(parent, directory);
  return rel !== "" && rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel);
}

function projectWorktree(project: string) {
  try {
    return realpathSync(execFileSync("git", ["-C",project,"rev-parse","--show-toplevel"], {encoding:"utf8",stdio:["ignore","pipe","pipe"]}).replace(/\r?\n$/, ""));
  } catch (error) {
    const stderr = String((error as {stderr?: string}).stderr);
    if (stderr.includes("not a git repository") || stderr.includes("must be run in a work tree")) return undefined;
    throw error;
  }
}

export function resolveProjectParent(project: string, parent: string, worktree: string) {
  if (!parent.trim() || isAbsolute(parent)) throw Error("Project parent must be a relative path");
  const path = resolve(project, parent);
  if (!nestedIn(project, path) || (path !== worktree && !nestedIn(path, worktree))) {
    throw Error("Project parent must be a strict ancestor in the same Git worktree: " + parent);
  }
  const ancestor = realpathSync(path);
  if (ancestor !== path || projectWorktree(ancestor) !== worktree) {
    throw Error("Project parent must be a strict ancestor in the same Git worktree: " + parent);
  }
  if (!existsSync(join(ancestor, loopConfig))) throw Error("Project parent is not initialized: " + ancestor);
  return ancestor;
}

export function projectSettings(directory: string) {
  const local = readProjectDefinition(directory);
  const {project, config, configPath, configText, goals, goalsPath, goalsText} = local;
  const worktree = projectWorktree(project);
  const definitions = [local];
  for (let cursor = local; cursor.config.parent !== undefined;) {
    if (!worktree) throw Error("A child project and its parent must be in the same Git worktree");
    cursor = readProjectDefinition(resolveProjectParent(cursor.project, cursor.config.parent, worktree));
    definitions.push(cursor);
  }
  definitions.reverse();
  if (definitions.length > 1) definitions.forEach(validateHierarchyControls);
  const {graph, ...composed} = composeProjectGoals(definitions.map(({project, outcome, goals}) => ({
    project, ...(outcome !== undefined && {outcome}), goals,
  })));
  const controls = definitions.flatMap(({configPath, configText, goalsPath, goalsText}) => [
    {path:configPath, text:configText}, {path:goalsPath, text:goalsText},
  ]);
  const localIds = new Set(goals.map(g => g.id));
  const entries: (QueueItem & {goal:string})[] = config.items ?? goals.map(g => ({id:g.id, goal:g.id, expects:g.statement}));
  if (!Array.isArray(entries)) throw Error("loop items must be an ordered array");
  if (config.capturePolicy !== undefined && !["required", "follow-up"].includes(config.capturePolicy)) {
    throw Error("Expected capturePolicy to be required or follow-up");
  }
  // Keep explicit ordering and the default goal items. Feedback work enters through
  // the same dependency, claim, and completion checks as a configured item.
  const workDirectory = feedbackWorkDirectory(project);
  const localWork = join(project, ".mnmx", "feedback", "work-items");
  const queued = new Map<string, FeedbackWorkItem>();
  for (const directory of new Set([localWork, workDirectory])) {
    if (!existsSync(directory)) continue;
    for (const name of readdirSync(directory).filter(name => /^[a-f0-9]{64}\.json$/.test(name)).sort()) {
      const item: FeedbackWorkItem = JSON.parse(readFileSync(join(directory, name), "utf8"));
      if (localIds.has(item.goal)) queued.set(item.id, item);
    }
  }
  const seen = new Set<string>();
  const items = [...entries, ...queued.values()].map(item =>
    config.capturePolicy === undefined ? item : {capturePolicy:config.capturePolicy, ...item}
  ).filter(item => {
    queueScope(item.id);
    if (seen.has(item.id) || typeof item.expects !== "string" || !item.expects.trim()) throw Error("Duplicate ID or missing outcome for loop item " + item.id);
    seen.add(item.id);
    const g = graph.get(item.goal);
    if (!localIds.has(g.id)) throw Error("Loop item must name a local project goal: " + item.goal);
    return composed.active && g.state === "active" && dependencyReadiness(graph, g.id).satisfied;
  });
  const mode = config.queueMode ?? "parallel";
  if (mode !== "parallel" && mode !== "ordered") throw Error("queueMode must be parallel or ordered");
  return {config, configPath, goalsPath, items, mode, configText, goalsText, worktree, controls, ...composed};
}

export function queueState(project: string, state = localPilotState(project), below = "") { // below: a child directory not created yet
  const prefix = execFileSync("git", ["-C",project,"rev-parse","--show-prefix"], {encoding:"utf8"}).trimEnd() + below;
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
    if (!settings.lineage.at(-1)!.goalIds.includes(work.goal) || !settings.goals.some(g => g.id === work.goal && g.state === "active")) {
      throw Error("Feedback work requires an active goal in the receiving project queue: " + work.goal);
    }
    if (settings.config.items?.some((entry: QueueItem) => entry.id === item.id)) throw Error("Feedback item ID is already configured: " + item.id);
  }
  mkdirSync(directory, {recursive:true});
  if (createStarterFile(path, JSON.stringify(item, null, 2) + "\n")) return item;
  return JSON.parse(readFileSync(path, "utf8")) as FeedbackWorkItem;
}

export function defaultCheck(project: string) {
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
  firstCommit(project, `rerun ${mnmxCommand} init`);
  const root = localPilotState(project), state = queueState(project, root);
  refuseDamaged(state); // Nothing is written for a project whose own folder is damaged.
  const found = state === root ? undefined : classifyState(root); // Root damage is reported and a child carries on.
  const damage = found?.kind === "damaged" ? found.message : undefined;
  if (found?.kind === "damaged" && !found.problems.length) throw Error(found.message); // A link to nothing: no child folder can be made under it.
  const identity = damage ? "damaged" : ensurePilot(root);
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
  ensurePilot(state);
  return {state:root, identity, ...(damage && {warning:damage}), goalsPath, configPath, eligible:items.map(item => item.id)};
}

/** IDs of finished items. The loop never gives out a finished item again. */
export async function finishedItems(directory: string) {
  if (refuseDamaged(queueState(directory)).kind !== "complete") return new Set<string>(); // Nothing is saved in this checkout yet.
  const records = await projectQueue(directory).engine.records(queueGoal);
  return new Set(records.filter(landed).flatMap(record => record.queueItem ?? []));
}

export function projectQueue(directory: string, revision = firstCommit(directory, "start a project loop")) {
  const settings = projectSettings(directory);
  const state = queueState(directory);
  requireState(state, directory);
  const writer = queueWriter(settings.worktree ?? directory, revision, settings.goals, state);
  return {...writer, state, settings, queue(id: string) {
    if (id !== queueGoal) throw Error("The initialized queue goal is project.queue");
    return {goal:id, items:settings.items, mode:settings.mode, actor:writer.actor, why:"Review the next project goal"};
  }};
}
