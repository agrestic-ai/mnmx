import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {firstCommit} from "./pilot.ts";

test("a newcomer outside Git or before a first commit gets the next step", () => {
  const directory = mkdtempSync(join(tmpdir(), "mnmx-first-commit-"));
  try {
    assert.throws(() => firstCommit(directory, "rerun mnmx init"),
      {message: "This directory is not a Git project. Run git init and create your first commit, then rerun mnmx init."});
    execFileSync("git", ["-C", directory, "init", "-q"]);
    assert.throws(() => firstCommit(directory, "rerun mnmx init"),
      {message: "Create your first commit, then rerun mnmx init."});
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});
