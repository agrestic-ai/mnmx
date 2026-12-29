import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const choosers = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_COMMON_DIR", "GIT_NAMESPACE", "GIT_CEILING_DIRECTORIES", "GIT_REFERENCE_BACKEND"];

/** The environment without the variables that choose a repository (a hook in a linked worktree sets GIT_DIR); other settings stay.
 * With `dir`, Git is told that exact repository, the folder's `.git` if it has one, else the folder, and never searches. */
export function repositoryEnv(dir?: string): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const name of choosers) delete env[name];
  if (dir !== undefined) env.GIT_DIR = existsSync(join(dir = realpathSync(dir), ".git")) ? join(dir, ".git") : dir;
  return env;
}

/** Make the process safe to run from a Git hook. A hook hands its programs GIT_INDEX_FILE, the user's staging area, which MNMX never needs;
 * it is removed first so Git calls, agents and checks cannot touch it.
 * A hook in a linked worktree also sets GIT_DIR without GIT_WORK_TREE, which makes Git treat the current folder as the project top.
 * When looking from the current folder finds the same repository, GIT_DIR tells nothing new, so drop it. A submodule or no repository leaves it. */
export function repairHookGitEnv(): void {
  delete process.env.GIT_INDEX_FILE;
  if (process.env.GIT_DIR === undefined || process.env.GIT_WORK_TREE !== undefined) return;
  const find = (env: NodeJS.ProcessEnv) => {
    try { return realpathSync(execFileSync("git", ["rev-parse", "--absolute-git-dir"], { env, stdio: ["ignore", "pipe", "ignore"] }).toString().trim()); } catch { return null; }
  };
  const own = find(process.env);
  if (own !== null && own === find(repositoryEnv())) delete process.env.GIT_DIR;
}
