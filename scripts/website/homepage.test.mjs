import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('the homepage shows the release install above the loop command', () => {
  const install = read('README.md').match(/^npm install --prefix \. --save-dev --save-exact https:\S+ https:\S+$/m)?.[0];
  assert.ok(install, 'README.md has the release install command');
  const section = read('website/index.html').match(/<section[^>]* id="harness"[\s\S]*?<\/section>/)[0];
  const visible = section.replace(/<details[\s\S]*?<\/details>/g, '');
  const installAt = visible.indexOf('<code>' + install + '</code>');
  const loopAt = visible.indexOf('<code>npx --no-install mnmx-harness loop ');
  assert.ok(installAt >= 0, 'install command is visible on the page');
  assert.ok(loopAt > installAt, 'install comes before the loop command');
});

test('the command reference says what to type when the shell does not find a command', () => {
  const sections = read('website/docs/cli.html').split('<section ').slice(1);
  for (const [i, bin] of ['mnmx', 'mnmx-harness'].entries())
    assert.ok(sections[i].split('<nav')[0].includes(`<p>If your shell does not find ${bin}, type npx --no-install ${bin} in its place.</p>`), bin);
});

test('each entry of the command reference has its own link', () => {
  const page = read('website/docs/cli.html');
  const ids = [...page.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  const links = [...page.matchAll(/<nav class="jump"[^]*?<\/nav>/g)].flatMap(nav => [...nav[0].matchAll(/href="#([^"]+)"/g)]).map(match => match[1]);
  assert.equal(new Set(links).size, links.length);
  assert.deepEqual(links.filter(link => !ids.includes(link)), []);
  assert.ok(links.includes('mnmx-harness-loop-doctor') && links.includes('mnmx-harness-loop-doctor-2'));
});

test('the recorded CLI check has a stable link into an open block', () => {
  const page = read('website/index.html');
  assert.equal(page.split('id="cli-check"').length, 2, 'one #cli-check target');
  const block = page.match(/<details[^>]* open>\s*<summary id="cli-check">[\s\S]*?<\/details>/)?.[0];
  assert.ok(block?.includes('<dt>Recorded verification</dt>'), '#cli-check opens on the recorded result');
  assert.match(page, /<section[^>]* id="harness"/);
  assert.match(page, /href="#harness"/);
});

const decode = text => text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const harnessSection = () => read('website/index.html').match(/<section[^>]* id="harness"[\s\S]*?<\/section>/)[0];

/** The text of the first code block after the page names a file. */
function exampleAfter(section, name) {
  const named = section.indexOf('<code>' + name + '</code>');
  assert.ok(named >= 0, 'the page names ' + name);
  const block = section.slice(named).match(/<pre[^>]*><code>([\s\S]*?)<\/code><\/pre>/)?.[1];
  assert.ok(block, 'a code block follows ' + name);
  return decode(block);
}

/** Save the files under the names the page gives them and load them the way the loop does before its first turn. */
async function loadAsTheLoopDoes(t, config, goals) {
  const project = mkdtempSync(join(tmpdir(), 'mnmx-homepage-'));
  t.after(() => rmSync(project, {recursive: true, force: true}));
  const goalsPath = join(project, JSON.parse(config).bundle, 'goals.json');
  mkdirSync(dirname(goalsPath), {recursive: true});
  writeFileSync(goalsPath, goals);
  writeFileSync(join(project, 'mnmx-harness.json'), config);
  // Loading reads the config, builds the goals with the engine and checks the adapters. It starts no agent.
  const {loadCritique} = await import('../../packages/harness/src/critique.mjs');
  const {normalizeAgent} = await import('../../packages/harness/src/contracts.mjs');
  const {argv} = await import('../../packages/harness/src/process.mjs');
  const settings = await loadCritique(join(project, 'mnmx-harness.json'));
  const builder = normalizeAgent(structuredClone(settings.config.agents?.builder ?? {type: 'codex'}), 'builder');
  if (settings.config.loopCheck !== undefined) argv(settings.config.loopCheck, {});
  return {settings, builder};
}

test('the config and goals file shown for Claude Code load as written', async t => {
  const section = harnessSection();
  const config = exampleAfter(section, 'mnmx-harness.json');
  const goals = exampleAfter(section, JSON.parse(config).bundle + '/goals.json');
  const {settings, builder} = await loadAsTheLoopDoes(t, config, goals);
  const shown = JSON.parse(goals);
  assert.deepEqual(settings.eligible.map(goal => goal.id), shown.map(goal => goal.id).sort(), 'the reviewer can investigate every goal shown');
  for (const goal of shown) assert.equal(settings.eligible.find(({id}) => id === goal.id).critique, goal.critique);
  assert.equal(settings.adapter.type, 'claude');
  assert.equal(builder.type, 'claude');
  const explained = section.slice(section.indexOf('</pre>', section.indexOf('<code>' + JSON.parse(config).bundle + '/goals.json</code>')));
  for (const field of Object.keys(shown[0])) assert.ok(explained.includes('<code>' + field + '</code>'), 'the page explains ' + field + ' after the example');
});

test('the review date, owners and project check named beside the examples are accepted', async t => {
  const section = harnessSection();
  const config = JSON.parse(exampleAfter(section, 'mnmx-harness.json'));
  const goals = JSON.parse(exampleAfter(section, config.bundle + '/goals.json'));
  const review = section.match(/<code>(\{(?:"|&quot;)at(?:"|&quot;):[^<]*\})<\/code>/)?.[1];
  assert.ok(review, 'the page shows a review date');
  const check = section.match(/<code>((?:"|&quot;)loopCheck(?:"|&quot;): \[[^<]*\])<\/code>/)?.[1];
  assert.ok(check, 'the page shows a loopCheck setting');
  goals[0].nextReview = JSON.parse(decode(review));
  Object.assign(config, JSON.parse('{' + decode(check) + '}'));
  const {settings} = await loadAsTheLoopDoes(t, JSON.stringify(config), JSON.stringify(goals));
  assert.deepEqual(settings.config.loopCheck, config.loopCheck);
  assert.equal(settings.eligible.length, goals.length);
  const acceptance = section.match(/<code>((?:"|&quot;)acceptance(?:"|&quot;): \{[^<]*\})<\/code>/)?.[1];
  assert.ok(acceptance, 'the page shows acceptance points');
  const points = JSON.parse('{' + decode(acceptance) + '}');
  const withPoints = await loadAsTheLoopDoes(t, JSON.stringify(config), JSON.stringify([{...goals[0], ...points}]));
  assert.deepEqual(withPoints.settings.eligible[0].acceptance, points.acceptance);
  const owners = [...section.matchAll(/<code>((?:op|team|role):[^<]+)<\/code>/g)].map(match => match[1]);
  assert.deepEqual(owners.map(owner => owner.split(':')[0]).sort(), ['op', 'role', 'team'], 'the page shows a person, a team and a role as owner');
  for (const owner of owners) {
    const loaded = await loadAsTheLoopDoes(t, JSON.stringify(config), JSON.stringify([{...goals[0], owner}]));
    assert.equal(loaded.settings.eligible.length, 1, 'a goal owned by ' + owner + ' loads');
  }
});

test('initializing keeps the goals file and lets the reader carry over limits and choose a check', async t => {
  const page = read('website/index.html');
  const said = page.match(/<section[^>]* aria-labelledby="subproject-title"[\s\S]*?<\/section>/)[0];
  const initAt = said.indexOf('<code>npx --no-install mnmx init</code>');
  assert.ok(initAt >= 0, 'the page gives the init command');
  assert.ok(said.indexOf('<code>npx --no-install mnmx project ') > initAt, 'init comes before the project commands');
  const setup = said.slice(initAt);
  for (const field of ['mnmx-harness.json', 'mnmx/loop.json', 'agents', 'limits', 'maxRepairs', 'loopCheck']) {
    assert.ok(setup.includes('<code>' + field + '</code>'), 'the setup instructions name ' + field);
  }
  assert.match(setup, /<code>loopCheck<\/code>[^<]*choose/i, 'compare checks before replacing an existing command');

  const config = exampleAfter(harnessSection(), 'mnmx-harness.json');
  const goals = exampleAfter(harnessSection(), JSON.parse(config).bundle + '/goals.json');
  const project = realpathSync(mkdtempSync(join(tmpdir(), 'mnmx-homepage-init-')));
  t.after(() => rmSync(project, {recursive: true, force: true}));
  mkdirSync(join(project, 'goals'));
  writeFileSync(join(project, 'goals', 'goals.json'), goals);
  const saved = {...JSON.parse(config), limits: {sessions: 1, elapsedMs: 60000}, maxRepairs: 0, loopCheck: ['node', '--test']};
  writeFileSync(join(project, 'mnmx-harness.json'), JSON.stringify(saved));
  writeFileSync(join(project, 'package.json'), JSON.stringify({scripts: {test: 'node --test'}}));
  const git = (...args) => execFileSync('git', ['-C', project, '-c', 'user.name=Homepage test', '-c', 'user.email=test@example.invalid', ...args], {stdio: 'pipe'});
  const {initializeGoals, projectSettings} = await import('@mnmx/engine/project');
  const {normalizeAgent} = await import('../../packages/harness/src/contracts.mjs');

  git('init', '-q');
  assert.throws(() => initializeGoals(project), 'a Git project with no commit is refused');
  git('add', 'goals/goals.json', 'mnmx-harness.json', 'package.json');
  git('commit', '-qm', 'Start the project');
  const initialized = initializeGoals(project);
  assert.equal(initialized.goalsPath, join(project, 'goals', 'goals.json'), 'init keeps the goals file the page had the reader save');
  assert.deepEqual(initialized.eligible, JSON.parse(goals).map(goal => goal.id));

  const loopFile = join(project, 'mnmx', 'loop.json');
  const generated = JSON.parse(readFileSync(loopFile, 'utf8'));
  assert.equal(generated.agents, undefined, 'init does not carry the agents block over');
  assert.deepEqual(generated.loopCheck, ['npm', 'test']);
  assert.notDeepEqual(generated.loopCheck, saved.loopCheck);
  // Keep the project's test command while carrying over the standalone settings.
  const {agents, limits, maxRepairs} = saved;
  writeFileSync(loopFile, JSON.stringify({...generated, agents, limits, maxRepairs}));
  const active = projectSettings(project).config;
  assert.deepEqual(active.limits, limits);
  assert.equal(active.maxRepairs, 0);
  assert.deepEqual(active.loopCheck, generated.loopCheck);
  const moved = active.agents;
  assert.equal(normalizeAgent(structuredClone(moved.reviewer), 'reviewer').type, 'claude');
  assert.equal(normalizeAgent(structuredClone(moved.builder), 'builder').type, 'claude');
});

test('the commands a reader types after the install start with npx --no-install', () => {
  // The install on this page puts no mnmx command on the shell's search path, so a bare command is not found.
  const page = read('website/index.html');
  const hero = /<figure[^>]* id="example">[\s\S]*?<\/figure>/;
  assert.match(page, hero, 'the example of one change to mnmx itself is set apart');
  const lines = [...page.replace(hero, '').matchAll(/<code>([\s\S]*?)<\/code>/g)].flatMap(match => decode(match[1]).split('\n')).map(line => line.trim());
  assert.deepEqual(lines.filter(line => /^mnmx(-harness)? /.test(line)), [], 'no command is written bare');
  for (const command of ['mnmx-harness loop ', 'mnmx init', 'mnmx project tree', 'mnmx project show']) {
    assert.ok(lines.some(line => line.startsWith('npx --no-install ' + command)), 'the page gives ' + command.trim() + ' with the prefix');
  }
});

test('the project instructions distinguish a committed turn from edits left after a failed check', () => {
  const section = read('website/index.html').match(/<section[^>]* aria-labelledby="subproject-title"[\s\S]*?<\/section>/)[0];
  const fields = [...section.matchAll(/<code>([^<]+)<\/code>/g)].map(match => match[1]);
  assert.ok(fields.includes('run') && fields.includes('result.json'), 'read the saved result in the run folder');
  // The project loop commits a successful change. A failed check can leave only local edits.
  for (const [status, location] of [['implemented', 'branch'], ['blocked', 'worktree']]) {
    const at = fields.indexOf(status);
    assert.ok(at >= 0, 'the page names the ' + status + ' status');
    assert.equal(fields[at + 1], location, 'look in the ' + location + ' for a ' + status + ' turn');
  }
});

test('the first turn links to the saved attempt and a check of the exact commit', () => {
  const page = read('website/index.html');
  assert.ok(harnessSection().includes('href="#saved-turn"'));
  const start = page.indexOf('<h3 id="saved-turn">');
  assert.ok(start > page.indexOf('<code>npx --no-install mnmx init</code>'));
  const guide = page.slice(start).split('</section>')[0];
  const commands = [...guide.matchAll(/<code>([^<]+)<\/code>/g)].map(match => match[1]);
  const status = commands.indexOf('npx --no-install mnmx loop --status');
  assert.ok(status >= 0, 'inspect without starting a worker');
  for (const key of ['runs', 'turns', 'item.id', 'worktree', 'base', 'candidate'])
    assert.ok(commands.indexOf(key) > status, 'show where to find ' + key);
  const review = 'git diff BASE...HASH\ngit branch --contains HASH';
  assert.ok(commands.indexOf(review) > commands.indexOf('candidate'));
  assert.ok(read('docs/cli.md').includes(review));
});

test('the local project commands can wrap without changing the command someone copies', () => {
  const section = read('website/index.html').match(/<section[^>]* aria-labelledby="subproject-title"[\s\S]*?<\/section>/)[0];
  const blocks = [...section.matchAll(/<pre class="run-command wrap" tabindex="0"><code>([^<]+)<\/code><\/pre>/g)];
  assert.deepEqual(blocks.map(block => block[1]), [
    'npx --no-install mnmx init',
    'npx --no-install mnmx loop',
    'npx --no-install mnmx loop --status',
    'git diff BASE...HASH\ngit branch --contains HASH',
    'npx --no-install mnmx project create guide --outcome guide.fix --statement "The guide explains how to fix each error."',
    'npx --no-install mnmx project tree',
    'npx --no-install mnmx project show',
  ]);
});

test('the settings file and source install can be read in a narrow pane', () => {
  const blocks = [...harnessSection().matchAll(/<pre([^>]*)><code>([\s\S]*?)<\/code><\/pre>/g)];
  assert.ok(blocks.some(block => block[2].includes('reviewer')));
  assert.ok(blocks.some(block => block[2].startsWith('npm ci')));
  for (const [, attrs] of blocks) {
    assert.match(attrs, /class="run-command wrap"/);
    assert.match(attrs, /tabindex="0"/);
  }
});
