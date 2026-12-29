import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { packageSite } from './package-site.mjs';

test('a texture change invalidates dependent CSS and preserves other URLs across releases', t => {
  const root = mkdtempSync(join(tmpdir(), 'mnmx-assets-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = join(root, 'website');
  mkdirSync(join(source, 'library'), {recursive:true});
  writeFileSync(join(source,'library','index.html'), '<link href="../style.css?v=old"><script src="./app.js"></script>');
  writeFileSync(join(source,'library','app.js'), 'void 0');
  writeFileSync(join(source,'style.css'), 'a{background:url("./texture.jpg")}');
  function build(name, texture) {
    writeFileSync(join(source,'texture.jpg'), texture);
    const dest = join(root,name);
    packageSite(source,dest);
    const html = readFileSync(join(dest,'library','index.html'),'utf8');
    const [,css,js] = html.match(/href="([^"]+)".*src="([^"]+)"/);
    const sheet = readFileSync(resolve(dest,'library',css),'utf8');
    const image = sheet.match(/url\("([^"]+)"\)/)[1];
    assert.equal(readFileSync(resolve(dest,'static-assets',image),'utf8'), texture);
    return {css,js};
  }
  const one=build('first','one');
  assert.deepEqual(build('repeat','one'),one);
  const two=build('changed','two');
  assert.notEqual(two.css,one.css);
  assert.equal(two.js,one.js);
});

// Without a 404.html at the top, Cloudflare Pages answers every unknown address with the homepage and status 200.
test('the published site has a not-found page whose links work from any address', t => {
  const root = mkdtempSync(join(tmpdir(), 'mnmx-not-found-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const dest = join(root,'public');
  packageSite(fileURLToPath(new URL('../../website/', import.meta.url)),dest);
  const html = readFileSync(join(dest,'404.html'),'utf8');
  const base = html.match(/<base href="([^"]+)">/)?.[1];
  const links = [...html.replace(/<base[^>]*>/,'').matchAll(/\s(?:href|src)="([^"]+)"/g)].map(m => m[1]).filter(url => !/^https?:/.test(url));
  assert.ok(links.some(url => /style\.[a-f\d]{32}\.css$/.test(url)), 'the page uses the packaged stylesheet');
  for (const address of ['https://mnmx.ai/nosuch','https://mnmx.ai/docs/old/page.html']) {
    for (const link of links) {
      const {origin,pathname} = new URL(link,new URL(base ?? '',address));
      assert.equal(origin,'https://mnmx.ai');
      const file = join(dest,pathname.endsWith('/') ? pathname + 'index.html' : pathname);
      assert.ok(existsSync(file), link + ' from ' + address);
    }
  }
});
