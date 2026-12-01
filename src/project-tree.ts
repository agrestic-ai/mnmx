import {execFileSync} from 'node:child_process';
import {existsSync, realpathSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {type Goal} from './goal.ts';
import {loopConfig, projectSettings, readProjectConfig, readProjectDefinition, resolveProjectParent, validateHierarchyControls} from './project.ts';

type ProjectNode = {
  project: string;
  outcome: {id:string; statement:string; state:Goal['state']} | null;
  active: boolean;
  children: ProjectNode[];
};

function node(project: string, goals: Goal[], id: string | undefined, ancestorsActive: boolean): ProjectNode {
  const outcome = id === undefined ? undefined : goals.find(g => g.id === id);
  if (id !== undefined && !outcome) throw Error('Unknown local project outcome ' + id + ' in ' + project);
  return {project, outcome:outcome ? {id:outcome.id, statement:outcome.statement, state:outcome.state} : null,
    active:ancestorsActive && (!outcome || outcome.state === 'active'), children:[]};
}

/** Discover links from the working checkout, including projects created since the last commit. */
export function projectTree(directory: string) {
  const root = realpathSync(directory);
  const settings = projectSettings(root);
  if (!settings.worktree) throw Error('Project tree discovery requires a Git worktree');
  const tree = node('.', settings.goals, settings.lineage.at(-1)!.outcome, settings.active);
  const projects = new Map([[root, tree]]);
  const files = execFileSync('git', ['-C', root, 'ls-files', '--cached', '--others', '--exclude-standard',
    '-z', '--', ':(glob)**/mnmx/loop.json'], {encoding:'utf8', maxBuffer:16 * 1024 * 1024});
  // Sort project directories, so every explicit parent is visited before its children.
  const candidates = new Set(files.split('\0').filter(Boolean).map(file => dirname(dirname(join(root, file)))));
  candidates.delete(root);
  for (const directory of [...candidates].sort()) {
    if (!existsSync(join(directory, loopConfig)) || realpathSync(directory) !== directory) continue;
    const definition = readProjectConfig(directory);
    const {config} = definition;
    if (config.parent === undefined) continue;
    const parent = projects.get(resolveProjectParent(directory, config.parent, settings.worktree));
    if (!parent) continue;
    if (!config.outcome) throw Error(directory + ': outcome must name a local goal');
    const local = readProjectDefinition(definition);
    validateHierarchyControls(local);
    const child = node(relative(root, directory), local.goals, config.outcome, parent.active);
    parent.children.push(child);
    projects.set(directory, child);
  }
  return tree;
}
