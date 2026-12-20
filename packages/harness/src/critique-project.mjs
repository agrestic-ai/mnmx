import {execFileSync, spawnSync} from 'node:child_process';
import {constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync} from 'node:fs';
import {dirname, isAbsolute, join, normalize, relative, sep} from 'node:path';
import {hash, manifest} from './storage.mjs';

// Agents inspect a disposable copy. Git projects include tracked and unignored working files.
export function reviewScope(scope = {}) {
  if (!scope || typeof scope !== 'object' || Array.isArray(scope) ||
      Object.keys(scope).some(k => !['include', 'exclude'].includes(k))) throw Error('Expected scope.include and scope.exclude path lists');
  for (const paths of Object.values(scope)) {
    if (!Array.isArray(paths) || paths.some(p => typeof p !== 'string' || !p.trim() ||
        isAbsolute(p) || normalize(p) !== p || p.split(sep).some(part => ['.', '..', ''].includes(part)))) {
      throw Error('Scope paths must be normalized project-relative files or directories');
    }
  }
  return Object.fromEntries(Object.entries(scope).map(([key, paths]) => [key, [...new Set(paths)].sort()]));
}

function visitFiles(project, excludedDirs, visitFile, scope = {}, explicitPaths = scope.include ?? []) {
  const skipped = new Set(['.git', '.mnmx', 'node_modules']);
  const include = file => {
    const path = join(project, file);
    const within = (child, parent) => child === parent || child.startsWith(parent + sep);
    return (!scope.include || scope.include.some(p => within(file, p) || within(p, file))) &&
      !scope.exclude?.some(p => within(file, p)) && !file.split(sep).some(part => skipped.has(part)) &&
      !excludedDirs.some(dir => path === dir || path.startsWith(dir + sep));
  };
  const visit = file => {
    const path = join(project, file);
    // A tracked directory can have been replaced by a symlink in the working tree.
    if (scope.include && !scope.include.some(p => file === p || file.startsWith(p + sep))) return;
    if (!existsSync(path) || realpathSync(path) !== path || !lstatSync(path).isFile()) return;
    visitFile(file, path);
  };
  const git = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], {cwd: project, encoding: 'utf8'});
  if (git.stdout?.trim() === 'true') {
    const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', '.'],
      {cwd: project, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
    // A profile may name a specific ignored capture. Directory scopes retain Git's ignore rules.
    const selected = new Set([...files.split('\0'), ...explicitPaths]);
    for (const file of selected) if (file && include(file)) visit(file);
  } else {
    function walk(dir) {
      for (const entry of readdirSync(dir, {withFileTypes: true})) {
        const path = join(dir, entry.name);
        const file = relative(project, path);
        if (!include(file)) continue;
        if (entry.isDirectory()) walk(path);
        else if (entry.isFile()) visit(file);
      }
    }
    walk(project);
  }
}

// The enclosing Git repository's root when it ignores the project folder itself.
export function ignoringRepository(project) {
  const git = (...args) => spawnSync('git', ['-C', project, ...args], {encoding: 'utf8'});
  const top = git('rev-parse', '--show-toplevel');
  return !top.status && top.stdout.trim() && git('check-ignore', '-q', '--', project).status === 0 ? top.stdout.trim() : null;
}

export function snapshotProject(projectPath, workspacePath, historyPath, scope) {
  scope = reviewScope(scope);
  const workspace = realpathSync(workspacePath);
  visitFiles(realpathSync(projectPath), [workspace, realpathSync(historyPath)], (file, path) => {
    const destination = join(workspace, file);
    mkdirSync(dirname(destination), {recursive: true});
    copyFileSync(path, destination, constants.COPYFILE_FICLONE);
  }, scope);
  const files = manifest(workspace);
  if (!Object.keys(files).length) {
    const top = ignoringRepository(projectPath);
    throw Error('The project has no files to critique' + (top ? ': the folder is ignored by the Git repository at ' + top + '. Remove it from that repository\'s ignore rules or give the project its own repository.' : ''));
  }
  return {files, revision: hash(JSON.stringify(files))};
}

export function changesSinceReview(project, history, files, explicitPaths) {
  const missing = new Set(Object.keys(files));
  const changed = [];
  visitFiles(project, [history], (file, path) => {
    missing.delete(file);
    if (!Object.hasOwn(files, file) || hash(readFileSync(path)) !== files[file]) changed.push(file);
  }, {}, explicitPaths);
  return [...new Set([...changed, ...missing])].sort();
}

export function projectManifest(project, history, explicitPaths) {
  const files = [];
  visitFiles(project, [history], (file, path) => files.push([file, hash(readFileSync(path))]), {}, explicitPaths);
  return Object.fromEntries(files);
}
