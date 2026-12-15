/**
 * mnmx's own goals: what must be true of this package, in its own format.
 * They are the test of "recoverable, not regenerable": given only these, a
 * harness should be able to rebuild something we would be satisfied with.
 *
 * The principles are the roots: every other goal serves one or more of them,
 * and the phases say what the package is for outside this repository. The
 * project adopts the TypeScript package policy and the goals that say what the
 * package must do; each of those holds on its acceptance entries being
 * demonstrated by passing tests, or on a mechanical check.
 */
import principles from "./principles.ts";
import maintain from "./maintain.ts";
import phases from "./phases.ts";
import adoption from "./adoption.ts";
import mnmx from "./mnmx.ts";
import tsPackage from "./ts-package.ts";
import headless from "./headless.ts";
import goalUnit from "./goal-unit.ts";
import graph from "./graph.ts";
import submit from "./submit.ts";
import records from "./records.ts";
import inputs from "./inputs.ts";
import claims from "./claims.ts";
import series from "./series.ts";
import signals from "./signals.ts";
import judges from "./judges.ts";
import gitTruth from "./git-truth.ts";
import apiSurface from "./api-surface.ts";
import publishable from "./publishable.ts";
import zeroDeps from "./zero-deps.ts";
import typecheck from "./typecheck.ts";
import tests from "./tests.ts";
import homepageDesign from "./homepage-design.ts";
import prose from "./prose.ts";
import errorsHumane from "./errors-humane.ts";
import testsFaithful from "./tests-faithful.ts";
import codeStory from "./code-story.ts";
import codeNarrative from "./code-narrative.ts";
import codeEssential from "./code-essential.ts";
import codeFocus from "./code-focus.ts";
import codeFidelity from "./code-fidelity.ts";
import codeCost from "./code-cost.ts";

export default [
  ...principles,
  maintain,
  ...phases,
  adoption,
  codeStory,
  codeNarrative,
  codeEssential,
  codeFocus,
  codeFidelity,
  codeCost,
  testsFaithful,
  errorsHumane,
  prose,
  homepageDesign,
  headless,
  goalUnit,
  graph,
  submit,
  records,
  inputs,
  claims,
  series,
  signals,
  judges,
  gitTruth,
  apiSurface,
  publishable,
  zeroDeps,
  typecheck,
  tests,
  tsPackage,
  mnmx,
];
