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
