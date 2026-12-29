import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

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
