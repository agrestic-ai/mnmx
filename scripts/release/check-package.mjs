/** Verify the actual npm publication boundary, including stale build output. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {newestSection, releaseVersionErrors} from './release-versions.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const harnessPackage = JSON.parse(read('packages/harness/package.json'));
const versionErrors = releaseVersionErrors({
  engine: JSON.parse(read('package.json')).version,
  harness: harnessPackage.version,
  harnessEngineRange: harnessPackage.dependencies['@mnmx/engine'],
  texts: {
    ...Object.fromEntries(['README.md', 'website/index.html', 'packages/harness/README.md'].map(path => [path, read(path)])),
    'CHANGELOG.md (newest section)': newestSection(read('CHANGELOG.md')),
  },
});
assert.deepEqual(versionErrors, [], `Release versions disagree:\n${versionErrors.join('\n')}`);

const output = execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm',
  ['pack', '--dry-run', '--json', '--ignore-scripts'], {encoding: 'utf8'});
const [pack] = JSON.parse(output);
const paths = new Set(pack.files.map(file => file.path));
for (const path of ['dist/index.js', 'dist/index.d.ts', 'README.md', 'LICENSE',
  'dist/cli.js', 'dist/pilot.js', 'docs/pilot.md', 'examples/pilot/observe-github.sh', 'docs/design.md', 'docs/harness.md', 'docs/cli.md', 'skills/mnmx/SKILL.md',
  'docs/standalone-harness.md', 'skills/goal-replay/SKILL.md', 'skills/goal-replay/references/standalone.md']) {
  assert(paths.has(path), `Missing published file: ${path}`);
}
for (const path of paths) {
  assert(!/(^|\/)(node_modules|testbed|reconstruction|testing|\.mnmx|\.agrestic|\.codex)(\/|$)/.test(path),
    `Private or research material in package: ${path}`);
  assert(!/\.test\.[^.]+$|(^|\/)\.env(?:\.|$)|\.(pem|key)$/.test(path),
    `Development or credential file in package: ${path}`);
}
const cli = pack.files.find(file => file.path === 'dist/cli.js');
assert(cli.mode & 0o111, 'Published CLI must be executable');
console.log(`Package boundary verified: ${pack.filename}, ${paths.size} files, ${pack.unpackedSize} unpacked bytes`);
