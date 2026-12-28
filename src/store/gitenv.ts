import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";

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
