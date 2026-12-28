import {execFileSync} from 'node:child_process';
import {lstatSync, mkdirSync, readFileSync, realpathSync} from 'node:fs';
import {isAbsolute, join, relative, resolve, sep} from 'node:path';
import {parseArgs} from 'node:util';
import {engineCommands} from './cli-help.ts';
import type {CommandResult} from './cli-json.ts';
import {queueScope} from './claim.ts';
import {goal} from './goal.ts';
import {classifyState, ensurePilot, firstCommit, localPilotState, refuseDamaged} from './pilot.ts';
import {createStarterFile, defaultCheck, loopConfig, projectSettings, queueGoal, queueState, validateHierarchyControls} from './project.ts';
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
        pilot:{goal:'demo', read:'mnmx read demo', check:'mnmx check demo',
          history:'Read shows the newest saved decision. Submit tests committed HEAD again. If replayed is true, it returned a prior decision without saving a new one. Check previews committed HEAD without saving a decision.',
          scope:'A saved decision covers the commit it names. It excludes local edits, untracked files and changes inside submodules.',
          inspect:'If pending.tracked is null, the count is unknown. Review staged edits with git diff --cached and unstaged edits with git diff.',
          pending:{tracked: pendingTracked(directory)}},
        loop:{command:'mnmx loop', requires:'@mnmx/harness'},
        ownership:{read:'mnmx read project.queue', note:'A reservation is auditable ownership only; it does not establish execution or approval.'},
      };
    }
  } catch {
    // An unreadable adapter need not prevent inspection of the project queue.
  }
  return {};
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
  if (!stat(join(directory, loopConfig))) throw Error('Run from an initialized project directory. To initialize a root project, run mnmx init.');
  return projectSettings(directory);
}

function describeProject(settings: ReturnType<typeof projectSettings>) {
  const {lineage, active, mode, items, controls} = settings;
  const local = lineage.at(-1)!;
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
    queue:{goal:queueGoal, mode, eligible:items.map(item => item.id), items},
  };
}

function createProject(directory: string, input: string, outcome: string, statement: string) {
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
  firstCommit(parent, 'rerun mnmx project create');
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
    const described = describeProject(settings);
    if (described.parent !== parent || described.outcome !== outcome ||
        !settings.goals.some(definition => definition.id === outcome && definition.statement === statement)) {
      throw Error('A different project already exists at ' + path);
    }
    if (readOptional(adapter) === undefined) publish(adapter, scaffold);
    ensurePilot(queueState(path));
    return {...described, ...warning, created:false};
  }

  const goalsText = JSON.stringify([spec], null, 2) + '\n';
  const configText = JSON.stringify({
    version:1, bundle:'.', parent:relative(path, parent), outcome, queueMode:'parallel', ...defaultCheck(path),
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
  return {...describeProject(projectSettings(path)), ...warning, created};
}

export function projectCommand(args: string[], directory: string): CommandResult {
  const [command, ...rest] = args;
  if (!command || ((command === '--help' || command === '-h') && !rest.length)) {
    const commands = engineCommands.filter(entry => entry.usage.startsWith('project '));
    return {result:{commands}, text:commands.map(entry => `mnmx ${entry.usage}\n  ${entry.description}\n`).join('\n')};
  }
  if (command === 'show' && !rest.length) {
    return {result:{...describeProject(loadProject(directory)), ...pilotGuidance(join(directory, adapterFile), directory)}};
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
  return {result:createProject(directory, path, outcome, statement)};
}
