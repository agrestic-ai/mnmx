import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('the homepage shows the release install above the loop command', () => {
  const install = read('README.md').match(/^npm install --save-exact https:\S+ https:\S+$/m)?.[0];
  assert.ok(install, 'README.md has the release install command');
  const section = read('website/index.html').match(/<section[^>]* id="harness"[\s\S]*?<\/section>/)[0];
  const visible = section.replace(/<details[\s\S]*?<\/details>/g, '');
  const installAt = visible.indexOf('<code>' + install + '</code>');
  const loopAt = visible.indexOf('<code>npx --no-install mnmx-harness loop ');
  assert.ok(installAt >= 0, 'install command is visible on the page');
  assert.ok(loopAt > installAt, 'install comes before the loop command');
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
  const owners = [...section.matchAll(/<code>((?:op|team|role):[^<]+)<\/code>/g)].map(match => match[1]);
  assert.deepEqual(owners.map(owner => owner.split(':')[0]).sort(), ['op', 'role', 'team'], 'the page shows a person, a team and a role as owner');
  for (const owner of owners) {
    const loaded = await loadAsTheLoopDoes(t, JSON.stringify(config), JSON.stringify([{...goals[0], owner}]));
    assert.equal(loaded.settings.eligible.length, 1, 'a goal owned by ' + owner + ' loads');
  }
});
