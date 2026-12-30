import {execFileSync} from 'node:child_process';
import {lstatSync, mkdirSync, readFileSync, realpathSync} from 'node:fs';
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {engineCommands, mnmxCommand} from './cli-help.ts';
import type {CommandResult} from './cli-json.ts';
import {queueScope} from './claim.ts';
import {goal} from './goal.ts';
import {classifyState, ensurePilot, firstCommit, localPilotState, refuseDamaged} from './pilot.ts';
import {createStarterFile, defaultCheck, finishedItems, loopConfig, projectSettings, queueGoal, queueState, validateHierarchyControls} from './project.ts';
import {projectTree} from './project-tree.ts';

export const rootScaffold = `import {fileURLToPath} from 'node:url';
export default ({localProject}) => localProject(fileURLToPath(new URL('.', import.meta.url)));
`;

/** Count staged and unstaged edits to tracked files without naming any path. */
function pendingTracked(directory: string): number | null {
  try {
    const status = execFileSync('git', ['--no-optional-locks', '-C', directory, 'status', '--porcelain=v1', '--untracked-files=no', '--ignore-submodules=all'],
      {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
    return status.split('\n').filter(line => line.length > 0).length;
  } catch {
    return null;
  }
}

// Only the generated root adapter routes demo to the Git pilot. Never load a user's adapter to give advice.
export function pilotGuidance(path: string, directory: string) {
  if (path !== resolve(adapterFile)) return {};
  try {
    if (readOptional(path) === rootScaffold) {
      return {
        pilot:{goal:'demo', read:mnmxCommand+' read demo', check:mnmxCommand+' check demo',
          history:'Read shows the newest saved decision. Submit tests committed HEAD again. If replayed is true, it returned a prior decision without saving a new one. Check previews committed HEAD without saving a decision.',
          scope:'A saved decision covers the commit it names. It excludes local edits, untracked files and changes inside submodules.',
          inspect:'If pending.tracked is null, the count is unknown. Review staged edits with git diff --cached and unstaged edits with git diff.',
          pending:{tracked: pendingTracked(directory)}},
        loop:{command:mnmxCommand+' loop', requires:'@mnmx/harness'},
        ownership:{read:mnmxCommand+' read project.queue', note:'A reservation is auditable ownership only; it does not establish execution or approval.'},
      };
    }
  } catch {
    // An unreadable adapter need not prevent inspection of the project queue.
  }
  return {};
}

type Settings = ReturnType<typeof projectSettings>;

/** Name the project files to commit: the loop commits its own copies on its branch, and Git does not merge those over uncommitted ones. */
export function commitNote(directory: string, settings: Settings, adapter: string, next = '') {
  const files = new Set([join(realpathSync(dirname(adapter)), basename(adapter)), ...settings.lineage.map(({project}) => join(project, adapterFile)), ...settings.controls.map(({path}) => path)]);
  const waiting = [...files].filter(file => execFileSync('git', ['--no-optional-locks', '--literal-pathspecs', '-C', dirname(file),
    'status', '--porcelain=v1', '--untracked-files=all', '--', file], {encoding:'utf8', stdio:['ignore', 'pipe', 'pipe']}));
  return waiting.length ? [`Commit these files before you run the loop: ${waiting.map(file => relative(directory, file)).join(', ')}. ` +
    'Otherwise Git refuses to merge the finished branch over them.' + next] : [];
}

const standalone = 'mnmx-harness.json';

// The settings that a loop reads from mnmx-harness.json and that init does not set. A test in packages/harness compares them with the harness.
const loopSettings = ['agents', 'loopCheck', 'maxRepairs', 'agentTimeoutMs', 'limits', 'scope', 'outcome', 'parent', 'items', 'queueMode', 'capturePolicy', 'verification',
  'engine', 'direction', 'localGoalIds', 'job', 'planInputTokenLimit', 'coverageEvery', 'claimPlans', 'dailyAttemptLimit', 'measurements', 'trackFindings', 'findingDecisions',
  'candidate', 'replayCases', 'smokeCheck', 'acceptanceReview', 'evidence', 'verifierEnv', 'verifierEnvKeys'];

/** Before init, the loop read its settings from mnmx-harness.json. Say which ones mnmx/loop.json lacks. */
export function movedSettings(project: string, {config:loop, goals, goalsPath}: Settings) {
  if (!stat(join(project, standalone))) return [];
  let start = `The loop now reads ${loopConfig} and no longer reads ${standalone}. `, old;
  try { old = JSON.parse(readFileSync(join(project, standalone), 'utf8')); }
  catch { return [start + `${standalone} is not valid JSON. Copy the settings you want to keep into ${loopConfig} yourself.`]; }
  if (!old || typeof old !== 'object') return [];
  // With checks, the file also configures mnmx-harness run. Its other settings belong there.
  if (old.checks) start = `The loop now reads ${loopConfig}. mnmx-harness run still reads ${standalone}. `;
  const missing = Object.keys(old).filter(name => (old.checks ? ['loopCheck', ...copied] : loopSettings).includes(name) && !isDeepStrictEqual(old[name], loop[name]));
  const unused = Array.isArray(old.goals) ? old.goals.filter((entry: {id: string, statement: string}) =>
    !goals.some(known => known.id === entry?.id && known.statement === entry.statement)).map((entry?: {id: string}) => entry?.id) : [];
  const bundle = !old.goals && typeof old.bundle === 'string' && resolve(project, old.bundle) !== resolve(project, 'mnmx', loop.bundle)
    ? [`"bundle" as ${JSON.stringify(relative(join(project, 'mnmx'), resolve(project, old.bundle)))}`] : [];
  const names = [...missing.map(name => JSON.stringify(name)), ...bundle];
  const advice = [
    ...(names.length ? [`To keep these settings, copy them into ${loopConfig}: ${names.join(', ')}.`] : []),
    ...(unused.length ? [`The loop does not use the goals in ${standalone}. To keep these goals, copy them into ${relative(project, goalsPath)}: ${unused.join(', ')}.`] : []),
  ];
  if (!advice.length && old.checks) return [];
  return [start + (advice.join(' ') || 'No settings need to be copied.')];
}

const scaffold = `import {fileURLToPath} from 'node:url';
export default ({projectQueue}) => projectQueue(fileURLToPath(new URL('.', import.meta.url)));
`;
const adapterFile = 'mnmx.config.mjs';
const createUsage = 'Usage: mnmx project create PATH --outcome ID --statement TEXT';

function stat(path: string) {
  return lstatSync(path, {throwIfNoEntry:false});
}

function readOptional(path: string) {
  const entry = stat(path);
  if (!entry) return undefined;
  if (!entry.isFile()) throw Error('Expected a regular file at ' + path);
  return readFileSync(path, 'utf8');
}

function requireMatch(path: string, expected: string) {
  const current = readOptional(path);
  if (current !== undefined && current !== expected) throw Error('A different file already exists at ' + path);
}

function publish(path: string, contents: string) {
  if (createStarterFile(path, contents)) return true;
  if (readOptional(path) !== contents) throw Error('A different file already exists at ' + path);
  return false;
}

function gitRoot(path: string) {
  try {
    return realpathSync(execFileSync('git', ['-C',path,'rev-parse','--show-toplevel'],
      {encoding:'utf8',stdio:['ignore','pipe','pipe']}).trimEnd());
  } catch {
    throw Error('The child project must be in the same Git worktree as its parent');
  }
}

function childPath(parent: string, input: string) {
  const path = resolve(parent, input);
  const nested = relative(parent, path);
  if (!nested || nested === '..' || nested.startsWith('..' + sep) || isAbsolute(nested)) {
    throw Error('The child project must be inside its parent');
  }
  let existing = parent;
  for (const part of nested.split(sep)) {
    const next = join(existing, part);
    const entry = stat(next);
    if (!entry) break;
    if (!entry.isDirectory()) throw Error('Expected a project directory at ' + next);
    existing = next;
  }
  if (gitRoot(parent) !== gitRoot(existing)) throw Error('The child project must be in the same Git worktree as its parent');
  return path;
}

function loadProject(directory: string) {
  if (!stat(join(directory, loopConfig))) throw Error('Run from an initialized project directory. To initialize a root project, run ' + mnmxCommand + ' init.');
  return projectSettings(directory);
}

const copied = ['agents', 'limits', 'maxRepairs', 'agentTimeoutMs'];

/** The settings that choose and limit the loop's agents. The harness uses Codex for an agent that is not set. */
function agentSettings({config}: Settings) {
  const {agents, ...limits} = Object.fromEntries(copied.filter(name => config[name] !== undefined).map(name => [name, config[name]]));
  return {agents:{reviewer:agents?.reviewer ?? {type:'codex'}, builder:agents?.builder ?? {type:'codex'}}, ...limits};
}

/** Say how to add work, because a finished item stays finished. */
function followUp({config, configPath, items}: Settings, finished: string[]) {
  const last = items.find(item => item.id === finished.at(-1))!;
  let number = 2;
  while (items.some(item => item.id === `${last.id}-${number}`)) number++;
  const example = JSON.stringify({id:`${last.id}-${number}`, goal:last.goal, expects:'What should be true afterwards'});
  return `A finished item does not run again. To add work, put an item with a new id in "items" in ${configPath}, for example "items": [${example}], and commit the file.` +
    (config.items || items.length === 1 ? '' : ' Only the items listed there will run, so also list the other goals you want worked on.');
}

async function describeProject(settings: Settings) {
  const {lineage, active, mode, items, controls} = settings;
  const local = lineage.at(-1)!;
  let done = new Set<string>(), warning: string | undefined;
  try { done = await finishedItems(local.project); }
  catch (error) { warning = 'Finished items may still be listed as eligible, because the saved history could not be read. ' + (error as Error).message; }
  const finished = items.map(item => item.id).filter(id => done.has(id));
  const origins = new Map(lineage.flatMap(layer => layer.goalIds.map(id => [id, layer.project] as const)));
  return {
    project:local.project,
    parent:lineage.at(-2)?.project ?? null,
    outcome:local.outcome ?? null,
    active,
    lineage,
    configPath:settings.configPath,
    goalsPath:settings.goalsPath,
    controls:controls.map(({path}) => path),
    goals:settings.goals.map(definition => {
      const project = origins.get(definition.id)!;
      return {...definition, project, inherited:project !== local.project};
    }),
    agentSettings:agentSettings(settings),
    queue:{goal:queueGoal, mode, eligible:items.map(item => item.id).filter(id => !done.has(id)), finished, items,
      ...(finished.length && {addWork:followUp(settings, finished)})},
    ...(warning && {warning}),
  };
}

const agentNames: {[type: string]: string} = {claude:'Claude Code', codex:'Codex', pi:'Pi', command:'your own command'};

/** Text for a terminal: file names and quoted input keep no codes that could change what the screen shows. */
export const printable = (text: string) => text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' ');

/** In a terminal, print what a person needs from a long result. Pipes and --json get the whole result. */
export function terminalText({warning, notes = []}: {warning?: string, notes?: string[]}, next: string) {
  return process.stdout.isTTY ? {text:printable([...(warning ? [warning] : []), ...notes, 'Next: ' + next].join('\n\n')) + '\n'} : {};
}

/** What a person needs to know before the first loop in a subproject. */
function childNotes(parent: string, settings: Settings, parentCheck?: unknown) {
  const {project} = settings.lineage.at(-1)!, name = relative(parent, project), config = relative(parent, settings.configPath);
  const {reviewer, builder} = agentSettings(settings).agents, {agents, limits, loopCheck} = settings.config, chosen = agents?.reviewer && agents.builder;
  return [
    `In ${name}, the loop uses ${agentNames[reviewer.type] ?? reviewer.type} to review and ${agentNames[builder.type] ?? builder.type} to build. ` + (chosen
      ? `This is set in ${config}. Later changes to the parent's settings do not change it.`
      : `Codex is used where no agent is set. To use Claude Code, set "agents": {"reviewer": {"type": "claude"}, "builder": {"type": "claude"}} in ${config}.`) +
      (reviewer.type === 'command' || builder.type === 'command' || limits?.reserve
        ? ` The commands in these settings run in ${name}. If one contains a relative path that is correct only in the parent's folder, change it.` : ''),
    (Array.isArray(loopCheck) ? `After each change, the loop runs ${loopCheck.join(' ')} in ${name}.` : `The loop has no check that it can run in ${name}. ` +
      `To add one, set "loopCheck" in ${config} to a list with a command that works in that folder, for example ["npm", "test"].`) +
      (parentCheck ? ` The parent's check (${[parentCheck].flat().join(' ')}) was not copied, because it was written for the parent's folder.` : ''),
    `The reviewer sees only the files in ${name}, so put what it must know there.`,
    ...commitNote(parent, settings, join(project, adapterFile), ` Then run the loop from ${name}: ${mnmxCommand} loop`),
  ];
}

async function createProject(directory: string, input: string, outcome: string, statement: string) {
  const parent = realpathSync(directory);
  const parentSettings = loadProject(parent);
  validateHierarchyControls({project:parent, ...parentSettings});
  const spec = {
    id:outcome, statement, owner:'role:maintainer' as const,
    acceptance:{outcome:statement},
    critique:'What evidence shows that this project delivers its outcome, and what gap remains?',
    nextReview:{on:'next project review'},
  };
  goal(spec);
  queueScope(outcome);
  if (outcome === queueGoal || parentSettings.goals.some(definition => definition.id === outcome)) {
    throw Error('Outcome ID is reserved or already defined in the parent lineage: ' + outcome);
  }
  firstCommit(parent, `rerun ${mnmxCommand} project create`);
  const path = childPath(parent, input);
  const root = localPilotState(parent), found = classifyState(root); // Root damage is reported and a child carries on.
  refuseDamaged(queueState(parent, root, relative(parent, path).split(sep).join('/') + '/'));
  if (found.kind === 'damaged' && !found.problems.length) throw Error(found.message); // A link to nothing: no child folder can be made under it.
  const warning = found.kind === 'damaged' ? {warning:found.message} : {};
  const controls = join(path, 'mnmx');
  const controlEntry = stat(controls);
  if (controlEntry && !controlEntry.isDirectory()) throw Error('Expected a project controls directory at ' + controls);
  const config = join(path, loopConfig);
  const goals = join(controls, 'goals.json');
  const adapter = join(path, adapterFile);
  if (readOptional(config) !== undefined) {
    const settings = projectSettings(path);
    const described = await describeProject(settings);
    if (described.parent !== parent || described.outcome !== outcome ||
        !settings.goals.some(definition => definition.id === outcome && definition.statement === statement)) {
      throw Error('A different project already exists at ' + path);
    }
    if (readOptional(adapter) === undefined) publish(adapter, scaffold);
    ensurePilot(queueState(path));
    return {...described, ...warning, created:false, notes:childNotes(parent, settings, parentSettings.config.loopCheck)};
  }

  const goalsText = JSON.stringify([spec], null, 2) + '\n';
  const configText = JSON.stringify({
    version:1, bundle:'.', parent:relative(path, parent), outcome, queueMode:'parallel', ...defaultCheck(path),
    // Copied, not inherited: the file then shows what the loop uses, and a parent edit cannot change the agent of an existing project.
    ...Object.fromEntries(copied.map(name => [name, parentSettings.config[name]])),
  }, null, 2) + '\n';
  requireMatch(adapter, scaffold);
  requireMatch(goals, goalsText);
  mkdirSync(controls, {recursive:true});
  childPath(parent, path);
  if (!stat(controls)?.isDirectory()) throw Error('Project destination changed during creation');
  ensurePilot(queueState(path));
  publish(goals, goalsText);
  publish(adapter, scaffold);
  // A project becomes initialized only after all of its supporting files are ready.
  const created = publish(config, configText);
  const settings = projectSettings(path);
  return {...await describeProject(settings), ...warning, created, notes:childNotes(parent, settings, parentSettings.config.loopCheck)};
}

export async function projectCommand(args: string[], directory: string): Promise<CommandResult> {
  const [command, ...rest] = args;
  if (!command || ((command === '--help' || command === '-h') && !rest.length)) {
    const commands = engineCommands.filter(entry => entry.usage.startsWith('project '));
    return {result:{commands}, text:commands.map(entry => `mnmx ${entry.usage}\n  ${entry.description}\n`).join('\n')};
  }
  if (command === 'show' && !rest.length) {
    return {result:{...await describeProject(loadProject(directory)), ...pilotGuidance(join(directory, adapterFile), directory)}};
  }
  if (command === 'tree' && !rest.length) return {result:projectTree(directory)};
  if (command !== 'create') throw Error('Usage: mnmx project create|show|tree');
  const {positionals, values, tokens} = parseArgs({
    args:rest, allowPositionals:true, tokens:true,
    options:{outcome:{type:'string'}, statement:{type:'string'}},
  });
  const [path] = positionals;
  const {outcome, statement} = values;
  if (positionals.length !== 1 || !path?.trim() || !outcome || !statement?.trim() ||
      tokens.filter(token => token.kind === 'option').length !== 2) throw Error(createUsage);
  const result = await createProject(directory, path, outcome, statement);
  const name = relative(result.parent!, result.project), quoted = /^[\w@%+=:,./-]+$/.test(name) ? name : process.platform === 'win32' ? `"${name}"` : `'${name.replaceAll("'", "'\\''")}'`;
  return {result, ...terminalText(result, `cd ${quoted} && ${mnmxCommand} loop`)};
}
