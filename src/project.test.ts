import {strict as assert} from "node:assert";
import {execFileSync} from "node:child_process";
import {mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test, type TestContext} from "node:test";
import {goal} from "./goal.ts";
import {resolveContext} from "./goal-context.ts";
import {composeProjectGoals, enqueueFeedbackWork, projectSettings} from "./project.ts";
import {resolve} from "./resolve.ts";

const goalSpec = (id: string) => ({id, statement:id + " succeeds", acceptance:{works:"The workflow succeeds"}, owner:"role:maintainer", nextReview:{on:"next review"}});

function repository(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "mnmx-project-")));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  execFileSync("git", ["init", "-q", root]);
  return root;
}

function writeProject(directory: string, config: object, goals: object[]) {
  const control = join(directory, "mnmx");
  mkdirSync(control, {recursive:true});
  writeFileSync(join(control, "loop.json"), JSON.stringify({version:1, bundle:".", ...config}));
  writeFileSync(join(control, "goals.json"), JSON.stringify(goals));
}

test("a project capture default covers generated work and respects an explicit requirement", t => {
  const root = repository(t);
  const goals = [goalSpec("game")];
  writeProject(root, {capturePolicy:"follow-up"}, goals);
  assert.partialDeepStrictEqual(projectSettings(root).items, [{id:"game", capturePolicy:"follow-up"}]);
  writeProject(root, {capturePolicy:"follow-up", items:[
    {id:"release", goal:"game", expects:"Verify playback", capturePolicy:"required"},
  ]}, goals);
  assert.partialDeepStrictEqual(projectSettings(root).items, [{id:"release", capturePolicy:"required"}]);
});

test("a nested project carries ancestor policy, context and source while queue work stays local", t => {
  const root = repository(t);
  const team = join(root, "team");
  const child = join(team, "component");
  const policy = {...goalSpec("policy"), measure:{demonstrated:true}, hold:{max:0}};
  const strategy = {...goalSpec("company"), context:{obligations:["policy"]}};
  writeProject(root, {outcome:"company", loopCheck:["root-only"], items:[{id:"root-item", goal:"company", expects:"root work"}]}, [strategy, policy]);
  writeProject(team, {parent:"..", outcome:"team"}, [goalSpec("team")]);
  writeProject(child, {parent:"..", outcome:"component"}, [goalSpec("component"), goalSpec("task")]);
  enqueueFeedbackWork(root, {feedbackId:"1".repeat(64), goal:"company", expects:"root feedback", observedVersion:"old", reviewedVersion:"new"});

  const settings = projectSettings(child);
  assert.deepEqual(settings.lineage, [
    {project:root, outcome:"company", goalIds:["company", "policy"]},
    {project:team, outcome:"team", goalIds:["team"]},
    {project:child, outcome:"component", goalIds:["component", "task"]},
  ]);
  assert.deepEqual(settings.items.map(i => i.id), ["component", "task"]);
  assert.equal(settings.config.loopCheck, undefined);
  assert.deepEqual(settings.controls.map(a => a.path), [root, team, child].flatMap(dir =>
    ["loop.json", "goals.json"].map(file => join(dir, "mnmx", file))));
  assert.deepEqual(settings.direction.map(({project, goal}) => [project, goal.id, goal.acceptance.works]), [
    [root, "company", "The workflow succeeds"],
    [root, "policy", "The workflow succeeds"],
    [team, "team", "The workflow succeeds"],
  ]);
  assert.throws(() => enqueueFeedbackWork(child, {feedbackId:"2".repeat(64), goal:"company", expects:"wrong scope", observedVersion:"old", reviewedVersion:"new"}), /receiving project queue/);
  assert.deepEqual(projectSettings(root).items.map(i => i.id.slice(0, 8)), ["root-ite", "feedback"]);

  writeProject(team, {parent:"..", outcome:"team"}, [{...goalSpec("team"), state:"finished"}]);
  assert.equal(projectSettings(child).active, false);
  assert.deepEqual(projectSettings(child).items, []);
  writeProject(team, {parent:"..", outcome:"team"}, [goalSpec("team")]);
  writeProject(child, {parent:"..", outcome:"component"}, [{...goalSpec("component"), state:"waiting"}, goalSpec("task")]);
  assert.deepEqual(projectSettings(child).items, []);
});

test("preloaded project catalogs compose without I/O and retain explicit local edges", () => {
  const policy = goal({...goalSpec("policy"), measure:{from:"artifact:tests", version:1, unit:"failures", value:(value: number) => value}, hold:{max:0}});
  const outcome = goal({...goalSpec("outcome"), governedBy:["detail"], serves:["detail"]});
  const detail = goal(goalSpec("detail"));
  const {graph} = composeProjectGoals([
    {project:"company", goals:[policy]},
    {project:"department", outcome:"outcome", goals:[outcome, detail]},
  ]);
  assert.deepEqual(graph.get("outcome").serves, ["detail"]);
  assert.ok(graph.get("outcome").governedBy.includes("detail"));
  for (const id of ["outcome", "detail"]) {
    assert.equal(resolve(graph, id).obligations[0]?.imposedBy, "policy");
  }
  assert.deepEqual(detail.governedBy, []);
});

test("ancestor bounds resolve before local policies and local outcome acceptance stays scoped", () => {
  const measure = {from:"artifact:confidence", version:1, unit:"points", value:(value: number) => value};
  const policy = (id: string, min: number) => goal({...goalSpec(id), measure, hold:{min}});
  const layer = goal(goalSpec("team"));
  const outcome = goal({...goalSpec("feature"), measure:{demonstrated:true}, hold:{max:0}});
  const task = goal({...goalSpec("task"), governedBy:["local-policy"]});
  const {graph} = composeProjectGoals([
    {project:"company", goals:[policy("base-policy", 1)]},
    {project:"department", outcome:"team", goals:[layer, policy("team-policy", 2)]},
    {project:"feature", outcome:"feature", goals:[outcome, task, policy("local-policy", 3)]},
  ]);
  const resolution = resolve(graph, "task");
  assert.deepEqual(resolution.obligations.map(o => [o.imposedBy, o.boundBy, o.bound]), [
    ["base-policy", "local-policy", {min:3}],
  ]);
  assert.equal(resolve(graph, "feature").obligations.length, 2);
});

test("explicit context chains preserve ancestor protection and priorities", () => {
  const protectedPolicy = goal({...goalSpec("policy"), measure:{demonstrated:true}, hold:{max:0}});
  const parentOutcome = goal({...goalSpec("company"), context:{obligations:["policy"],
    groups:[{id:"priority", priorities:[{goal:"company", scope:"company"}]}]}});
  const unrelated = goal({...goalSpec("unrelated"), context:{}});
  const path = goal(goalSpec("path"));
  const localOutcome = goal({...goalSpec("outcome"), context:{parent:"path"}});
  const task = goal({...goalSpec("task"), context:{parent:"path"}});
  const company = {project:"company", outcome:"company", goals:[protectedPolicy, parentOutcome, unrelated]};
  const child = {project:"department", outcome:"outcome", goals:[localOutcome, path, task]};
  const {graph} = composeProjectGoals([company, child]);
  assert.equal(graph.get("outcome").context?.parent, "path");
  assert.equal(graph.get("task").context?.parent, "path");
  assert.equal(graph.get("path").context?.parent, "company");
  for (const id of ["outcome", "task"]) {
    assert.deepEqual(resolve(graph, id).obligations[0]?.protectedBy, ["company"]);
    assert.equal(resolveContext(graph, id)?.groups[0]?.priorities[0]?.goal, "company");
  }
  for (const target of [localOutcome, task]) {
    const incompatible = {...child, goals:child.goals.map(g => g === target ? {...g, context:{parent:"unrelated"}} : g)};
    assert.throws(() => composeProjectGoals([company, incompatible]),
      new RegExp(`${target.id}: project context must inherit from ancestor outcome company`));
  }
});

test("project hierarchy rejects unresolved or unsafe project links and goal collisions", t => {
  const root = repository(t);
  const child = join(root, "child");
  writeProject(child, {parent:"..", outcome:"child"}, [goalSpec("child")]);
  assert.throws(() => projectSettings(child), /parent is not initialized/);
  writeProject(root, {}, [goalSpec("root")]);
  for (const parent of [".", "../..", "../sibling", root]) {
    writeProject(child, {parent, outcome:"child"}, [goalSpec("child")]);
    assert.throws(() => projectSettings(child), /parent must be/);
  }
  const nested = join(child, "nested");
  writeProject(nested, {parent:"../..", outcome:"nested"}, [goalSpec("nested")]);
  execFileSync("git", ["init", "-q", child]);
  assert.throws(() => projectSettings(nested), /same Git worktree/);
  rmSync(join(child, ".git"), {recursive:true});
  writeProject(child, {parent:"..", outcome:"root"}, [goalSpec("child")]);
  assert.throws(() => projectSettings(child), /outcome must name a local goal/);
  writeProject(child, {parent:"..", outcome:"root"}, [goalSpec("root")]);
  assert.throws(() => projectSettings(child), /defined twice in the project lineage/);
  writeProject(child, {parent:"..", outcome:"child", items:[{id:"imported", goal:"root", expects:"work"}]}, [goalSpec("child")]);
  assert.throws(() => projectSettings(child), /must name a local project goal/);
  writeProject(child, {parent:"..", outcome:"child"}, [{...goalSpec("child"), serves:["missing"]}]);
  assert.throws(() => projectSettings(child), /unknown goal "missing"/);
  writeProject(child, {parent:"..", outcome:"child", bundle:"../alias"}, [goalSpec("child")]);
  symlinkSync("mnmx", join(child, "alias"), "dir");
  assert.throws(() => projectSettings(child), /controls must use direct paths/);
});
