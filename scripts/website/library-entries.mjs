import * as stdlib from '../../src/stdlib.ts';

export const packageName = '@mnmx/engine/stdlib';

export const categories = {
  build: 'Build checks',
  review: 'Review goals',
  authoring: 'Goal authoring',
  design: 'Visual language',
};

const judge = { kind: 'agent', id: 'example-reviewer', model: 'example-model', prompt: './reviewer.md' };
const owner = `const owned = goal.with({
  owner: 'team:checkout',
  nextReview: { on: 'change' },
});`;

function adopt(names, expression, setup = '') {
  const imports = names.length === 1 ? ` ${names[0]} ` : `\n  ${names.join(',\n  ')},\n`;
  return `import { ${setup ? 'agent, ' : ''}goal } from '@mnmx/engine';
import {${imports}} from '${packageName}';

${owner}${setup ? `\n\n${setup}` : ''}

export default owned(${expression});`;
}

const reviewer = `const reviewer = agent({
  id: 'checkout-reviewer',
  model: 'project-review-model',
  prompt: './reviewer.md',
});`;

function adoptReviewed(names, expression) {
  return adopt(names, expression, reviewer);
}

const slice = `const bundle = compatibilitySlice({
  project: 'router',
  owner: 'team:routing',
  nextReview: { on: 'release' },
  scope: 'Match the documented URL patterns.',
  focus: 'Preserve optional parameters.',
  behaviors: {
    'optional-id': 'Match both /users and /users/42.',
  },
});`;

function outcomeEntry(name, slug, title, summary, inputs, note) {
  return {slug, title, summary, category:'review', source:'outcome-goals', exampleSpec:true,
    spec:stdlib[name](inputs), example:adopt([name], `${name}(${JSON.stringify(inputs, null, 2)})`),
    notes:[note]};
}

const station = {person:'A passenger', entry:'the station board command', surface:'the exported sign', anchor:'Central station'};

export const entries = {
  visualLegibilityInUse: outcomeEntry('visualLegibilityInUse','visual-legibility-in-use','Visual legibility in use',
    'Review what a person can recognize at the delivered viewing size.',
    {...station, id:'board.legibility', observation:'the posted destination and platform are readable',
      viewing:'320 × 96 pixels', compositing:'each label fits its row', exceptions:'solid yellow platform badges'},
    'Describe the scene before consulting the commitment. Assess recognition and compositing separately.'),
  ordinaryEndToEndOutcome: outcomeEntry('ordinaryEndToEndOutcome','ordinary-end-to-end-outcome','Ordinary end-to-end outcome',
    'Follow a public entry point through to the result its consumer receives.',
    {...station, id:'board.delivery', initial:'the current dispatch sheet', budget:'one invocation per station',
      observation:'the platform on the sign matches the requested station'},
    'Use matched starting states and change one input when testing a causal claim.'),
  representativeCoverage: outcomeEntry('representativeCoverage','representative-coverage','Representative coverage',
    'Find missing members and distribution gaps using an independent reference.',
    {id:'board.coverage', anchor:'weekday service', population:'open stations', reference:'the operations timetable',
      slices:'line and time of day', unknowns:'pending reopenings'},
    'Look for an eligible slice with few or zero observations. Record the reference and any unresolved membership.'),
  boundedUnattendedProgress: outcomeEntry('boundedUnattendedProgress','bounded-unattended-progress','Bounded unattended progress',
    'Trace a scheduled wake across continuation to independent verification.',
    {id:'board.refresh', anchor:'morning refresh', schedule:'the five-minute dispatch job', unit:'one admitted revision',
      limits:'two eligible wakes', terminal:'a published sign matching the revision', failureScope:'the affected station'},
    'Retain a real eligible wake, ownership and run identity through the terminal read. Keep assisted and deferred outcomes visible.'),
  buildTypecheck: {
    slug: 'build-typecheck', title: 'Typecheck', category: 'build',
    summary: 'Require a strict TypeScript build with zero compiler errors.',
    spec: stdlib.buildTypecheck(),
    example: adopt(['buildTypecheck'], 'buildTypecheck()'),
    notes: ['Supply an `artifact:typecheck` report with an `errors` count. Run the compiler in strict mode when producing that evidence.'],
  },
  buildTests: {
    slug: 'build-tests', title: 'Passing tests', category: 'build',
    summary: 'Require a passing test suite and optionally validate its acceptance references.',
    spec: stdlib.buildTests(),
    variant: { call: 'buildTests({ validateTags: true })', spec: stdlib.buildTests({ validateTags: true }) },
    example: adopt(['buildTests'], 'buildTests()'),
    notes: ['Supply an `artifact:tests` report with `ok` and `failed`. The hold passes when the runner reports success and zero failures.', 'With `validateTags: true`, include a `mistagged` array of unrecognized acceptance references. The check adds those references to the failure count.'],
  },
  testsFaithful: {
    slug: 'tests-faithful', title: 'Faithful tests', category: 'review',
    summary: 'Review how well the test suite demonstrates the behavior users rely on.',
    spec: stdlib.testsFaithful(judge),
    example: adoptReviewed(['testsFaithful'], 'testsFaithful(reviewer)'),
    notes: ['Give your reviewer the behavioral contracts and the tests that exercise them. The rubric checks coverage of important boundaries and failures, the strength of assertions, and the clarity of scenarios.'],
  },
  errorsHumane: {
    slug: 'errors-humane', title: 'Humane errors', category: 'review',
    summary: 'Check that error messages give sound recovery advice and keep internals private.',
    spec: stdlib.errorsHumane(judge),
    example: adoptReviewed(['errorsHumane'], 'errorsHumane(reviewer)'),
    notes: ['Give your reviewer the changed messages and the conditions that trigger them. The rubric asks whether each recovery step works for the affected caller.'],
  },
  crispAnalyticalAmericanEnglish: {
    slug: 'crisp-analytical-american-english', title: 'Crisp Analytical American English', category: 'review',
    summary: 'Review public prose for clarity, concrete evidence, and fidelity to source facts.',
    spec: stdlib.crispAnalyticalAmericanEnglish(judge),
    example: adoptReviewed(['crispAnalyticalAmericanEnglish'], 'crispAnalyticalAmericanEnglish(reviewer)'),
    notes: ['Give your reviewer the passage and its source facts. The rubric asks the reviewer to quote a consequential edit and check that it preserves the relevant facts and qualifications.'],
  },
  maintainProjectGoals: {
    slug: 'maintain-project-goals', title: 'Maintain project goals', category: 'authoring',
    summary: 'Get proposals to revise stale goals, prune duplicates and cover missing outcomes.',
    spec: stdlib.maintainProjectGoals(),
    example: adopt(['maintainProjectGoals'], 'maintainProjectGoals()'),
    notes: ['Add this goal to the project’s critique configuration. Run `mnmx-harness critique critique.config.mjs --goal goals.maintain --budget 1` to see proposals. Run `mnmx-harness loop --goal goals.maintain --budget 1 --turns 1` to let the loop accept and verify a revision. The turn report records the decision and its rationale.'],
  },
  demonstratedGoal: {
    slug: 'demonstrated-goal', title: 'Demonstrated goal', category: 'authoring',
    summary: 'Turn named acceptance entries into a goal that requires passing evidence for each entry.',
    exampleSpec: true,
    spec: stdlib.demonstratedGoal({ id: 'routes.optional', acceptance: { 'without-id': 'The route /users/:id? matches /users.' } }),
    example: adopt(['demonstratedGoal'], `demonstratedGoal({
  id: 'routes.optional',
  acceptance: {
    'without-id': 'The route /users/:id? matches /users.',
  },
})`),
    notes: ['A single acceptance entry supplies the statement by default. Provide `statement` when the goal has multiple entries. The returned spec requires zero missing demonstrations.'],
  },
  acceptanceWithExamples: {
    slug: 'acceptance-with-examples', title: 'Acceptance examples', category: 'authoring',
    summary: 'Add concrete scenarios and expected results to an acceptance entry.',
    example: `import { acceptanceWithExamples } from '${packageName}';

const acceptance = {
  'optional-id': acceptanceWithExamples('Match optional route parameters.', [
    { scenario: 'Visit /users', result: 'Match with no id' },
    { scenario: 'Visit /users/42', result: 'Match with id 42' },
  ]),
};`,
    notes: ['Use the returned string as the value of your acceptance entry. Each example adds a scenario and result to the specification. Passing checks provide the evidence.'],
  },
  compatibilitySlice: {
    slug: 'compatibility-slice', title: 'Compatibility slice', category: 'authoring',
    summary: 'Generate portable goals and a submission manifest for a scoped reconstruction.',
    example: `import { compatibilitySlice } from '${packageName}';\n\n${slice}`,
    notes: ['Supply the project scope, implementation focus, owner, review trigger, and required behaviors. Use a `behaviors` map to generate goal IDs or a `goals` array to keep existing IDs and group related entries.', 'Write `bundle.goals` to `goals.json` and `bundle.submission` to `submission.json`. The manifest places submissions under the implementation context while the charter protects all behavioral obligations.'],
  },
  compatibilityReadme: {
    slug: 'compatibility-readme', title: 'Compatibility README', category: 'authoring',
    summary: 'Append a compatibility slice’s goal schema and inherited context to a project contract.',
    source: 'compatibility-readme',
    example: `import { compatibilityReadme } from '${packageName}';
import { bundle, contract } from './project-goals.ts';

const readme = compatibilityReadme(bundle, contract);`,
    notes: ['Pass the result of `compatibilitySlice` and the project’s contract as Markdown. Write the returned string alongside `goals.json` so the builder can read the contract, protected obligations, and project focus together.'],
  },
  javascriptCompatibilityReadme: {
    slug: 'javascript-compatibility-readme', title: 'JavaScript compatibility README', category: 'authoring',
    summary: 'Generate builder instructions with the JavaScript testbed’s reconstruction template.',
    source: 'compatibility-readme',
    example: `import { javascriptCompatibilityReadme } from '${packageName}';
import { bundle } from './project-goals.ts';

const readme = javascriptCompatibilityReadme(bundle, {
  introduction: '# Router compatibility',
  packagePolicy: 'Use no runtime dependencies.',
  scope: 'Match the documented URL patterns.',
  exclusions: 'URL generation and middleware.',
});`,
    notes: ['Pass the result of `compatibilitySlice` and four Markdown sections. The template adds the testbed’s JavaScript defaults, goal schema, and inherited context.'],
  },
  mnmxVisualLanguage: {
    slug: 'mnmx-visual-language', title: 'mnmx visual language', category: 'design',
    summary: 'Inspect or adopt the palette, typography, and interaction rules used by mnmx.',
    source: 'visual-language', language: stdlib.mnmxVisualLanguage,
    example: adoptReviewed(['mnmxVisualLanguage', 'visualLanguageGoal'], 'visualLanguageGoal(mnmxVisualLanguage, reviewer)'),
    notes: ['Import the preset as a `VisualLanguage`. Use `visualLanguageGoal` to review an interface against it or `defineVisualLanguage` to derive a project-specific style.'],
  },
  defineVisualLanguage: {
    slug: 'define-visual-language', title: 'Define a visual language', category: 'design',
    summary: 'Define a design system with named tokens and rules, with optional inheritance.',
    source: 'visual-language',
    example: `import { defineVisualLanguage, mnmxVisualLanguage } from '${packageName}';

export const studio = defineVisualLanguage({
  extends: mnmxVisualLanguage,
  id: 'design.studio',
  name: 'Studio',
  tokens: { accent: '#245746' },
  rules: { layout: 'Align the list and its filters on a shared left edge.' },
});`,
    notes: ['A `VisualLanguage` has an ID, name, tokens, and rules. Child definitions replace inherited values by key. Resolved tokens and rules are immutable.', 'Supply at least one rule across the definition and its parent. Token and rule names use lowercase hyphenated keys.'],
  },
  visualLanguageGoal: {
    slug: 'visual-language-goal', title: 'Visual language goal', category: 'design',
    summary: 'Turn a design system’s tokens and rules into acceptance entries for review.',
    source: 'visual-language',
    exampleSpec: true,
    spec: stdlib.visualLanguageGoal(stdlib.mnmxVisualLanguage, judge),
    example: adoptReviewed(['mnmxVisualLanguage', 'visualLanguageGoal'], 'visualLanguageGoal(mnmxVisualLanguage, reviewer)'),
    notes: ['Pass a resolved `VisualLanguage` and your project’s reviewer. The goal takes its ID from the language. Each token and rule becomes an acceptance entry the reviewer can evaluate.'],
  },
};

const documented = Object.keys(entries).sort();
const exported = Object.keys(stdlib).sort();
if (documented.join() !== exported.join()) {
  throw Error(`Update the standard library catalog. Exports: ${exported.join(', ')}. Catalog: ${documented.join(', ')}.`);
}
