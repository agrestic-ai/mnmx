/**
 * Agrestic's own goals: what must be true of this package, in its own format.
 * They are the test of "recoverable, not regenerable": given only these, a
 * harness should be able to rebuild something we would be satisfied with.
 *
 * The principles are the roots: every other goal serves one or more of them.
 * The goals that say what the package must do govern the project, and each
 * holds on its acceptance entries being demonstrated by passing tests.
 */
import principles from "./principles.ts";
import agrestic from "./agrestic.ts";
import headless from "./headless.ts";
import goalUnit from "./goal-unit.ts";
import graph from "./graph.ts";
import submit from "./submit.ts";
import records from "./records.ts";
import inputs from "./inputs.ts";
import claims from "./claims.ts";
import series from "./series.ts";
import judges from "./judges.ts";
import gitTruth from "./git-truth.ts";
import apiSurface from "./api-surface.ts";
import publishable from "./publishable.ts";
import zeroDeps from "./zero-deps.ts";
import typecheck from "./typecheck.ts";
import tests from "./tests.ts";
import codeStory from "./code-story.ts";
import codeNarrative from "./code-narrative.ts";
import codeEssential from "./code-essential.ts";
import codeFocus from "./code-focus.ts";
import codeFidelity from "./code-fidelity.ts";

export default [
  ...principles,
  codeStory,
  codeNarrative,
  codeEssential,
  codeFocus,
  codeFidelity,
  headless,
  goalUnit,
  graph,
  submit,
  records,
  inputs,
  claims,
  series,
  judges,
  gitTruth,
  apiSurface,
  publishable,
  zeroDeps,
  typecheck,
  tests,
  agrestic,
];
