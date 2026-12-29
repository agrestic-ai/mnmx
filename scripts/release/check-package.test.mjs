import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {caretAccepts, newestSection, releaseVersionErrors} from './release-versions.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const base = {engine: '0.2.0', harness: '0.6.0', harnessEngineRange: '^0.2.0'};
const good = 'https://github.com/o/r/releases/download/v0.2.0/mnmx-engine-0.2.0.tgz /tmp/mnmx-harness-0.6.0.tgz';

test('release links that match the package versions pass', () => {
  assert.deepEqual(releaseVersionErrors({...base, texts: {fixture: good}}), []);
});

test('an engine file name from the older release is an error', () => {
  const errors = releaseVersionErrors({...base, texts: {fixture: good.replace('mnmx-engine-0.2.0', 'mnmx-engine-0.1.0')}});
  assert.equal(errors.length, 1);
  assert.match(errors[0], /engine file names 0\.1\.0/);
});

test('a release link and a harness file from the older release are errors', () => {
  assert.equal(releaseVersionErrors({...base, texts: {fixture: 'releases/download/v0.1.0/x'}}).length, 1);
  assert.equal(releaseVersionErrors({...base, texts: {fixture: 'releases/tag/v0.1.0'}}).length, 1);
  assert.equal(releaseVersionErrors({...base, texts: {fixture: 'mnmx-harness-0.5.1.tgz'}}).length, 1);
});

test('a harness range that does not accept the engine is an error', () => {
  const errors = releaseVersionErrors({...base, harnessEngineRange: '^0.1.0', texts: {fixture: good}});
  assert.equal(errors.length, 1);
  assert.match(errors[0], /does not accept engine 0\.2\.0/);
});

test('caret ranges follow npm for 0.x and later versions', () => {
  assert.equal(caretAccepts('^0.2.0', '0.2.5'), true);
  assert.equal(caretAccepts('^0.2.1', '0.2.0'), false);
  assert.equal(caretAccepts('^0.2.0', '0.3.0'), false);
  assert.equal(caretAccepts('^1.2.0', '1.9.0'), true);
  assert.equal(caretAccepts('^1.2.0', '2.0.0'), false);
});

test('the real README, homepage and harness guide match the package versions', () => {
  const engine = JSON.parse(read('package.json')).version;
  const harnessPackage = JSON.parse(read('packages/harness/package.json'));
  const errors = releaseVersionErrors({
    engine, harness: harnessPackage.version, harnessEngineRange: harnessPackage.dependencies['@mnmx/engine'],
    texts: {'README.md': read('README.md'), 'website/index.html': read('website/index.html'),
      'packages/harness/README.md': read('packages/harness/README.md')},
  });
  assert.deepEqual(errors, []);
});

test('only the newest changelog section is checked, since older sections name older files', () => {
  const changelog = '# Changelog\n\n## v0.2.0\n\nFiles: mnmx-engine-0.2.0.tgz\n\n## v0.1.0\n\nFiles: mnmx-engine-0.1.0.tgz, releases/download/v0.1.0/x\n';
  const section = newestSection(changelog);
  assert.match(section, /0\.2\.0/);
  assert.doesNotMatch(section, /0\.1\.0/);
  assert.deepEqual(releaseVersionErrors({...base, texts: {changelog: section}}), []);
  assert.equal(releaseVersionErrors({...base, texts: {changelog: newestSection(changelog.replace('## v0.2.0\n\nFiles: mnmx-engine-0.2.0', '## v0.2.0\n\nFiles: mnmx-engine-0.1.0'))}}).length, 1);
  assert.equal(newestSection('no headings'), '');
});

test('the real changelog names the current files in its newest section', () => {
  const section = newestSection(read('CHANGELOG.md'));
  const engine = JSON.parse(read('package.json')).version;
  assert.ok(section.includes(engine), `the newest changelog section names ${engine}`);
  const harnessPackage = JSON.parse(read('packages/harness/package.json'));
  assert.deepEqual(releaseVersionErrors({engine, harness: harnessPackage.version,
    harnessEngineRange: harnessPackage.dependencies['@mnmx/engine'], texts: {'CHANGELOG.md': section}}), []);
});
