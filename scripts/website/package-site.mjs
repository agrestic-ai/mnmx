import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const website = fileURLToPath(new URL('../../website/', import.meta.url));
const staticTypes = new Set(['.css', '.js', '.mjs', '.svg', '.jpg', '.jpeg', '.png', '.webp', '.woff2']);
const prefix = 'static-assets';

// The output is also served under GitHub Pages' repository path. Keep references relative.
export function packageSite(source, output) {
  mkdirSync(output, { recursive: true });
  const assets = join(output, prefix);
  mkdirSync(assets);
  const published = new Map();

  function rewrite(url, owner, destination) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return url;
    const parsed = new URL(url, pathToFileURL(owner));
    if (!staticTypes.has(extname(parsed.pathname))) return url;
    const target = url.startsWith('/') ? resolve(source, '.' + parsed.pathname) : fileURLToPath(parsed);
    if (relative(source, target).startsWith('..' + sep)) throw Error('Asset outside website: ' + url);
    const file = fingerprint(target);
    parsed.searchParams.delete('v');
    return relative(dirname(destination), file).split(sep).join('/') + parsed.search + parsed.hash;
  }

  function fingerprint(path) {
    if (published.has(path)) return published.get(path);
    const ext = extname(path);
    let bytes = readFileSync(path);
    if (ext === '.css') {
      const css = bytes.toString().replace(/url\(\s*(["']?)([^)"']+)\1\s*\)/gi,
        (original, quote, url) => {
          const next = rewrite(url, path, join(assets, basename(path)));
          return next === url ? original : 'url(' + quote + next + quote + ')';
        });
      bytes = Buffer.from(css);
    }
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
    const file = join(assets, basename(path, ext) + '.' + hash + ext);
    writeFileSync(file, bytes);
    published.set(path, file);
    return file;
  }

  function copyDirectory(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'README.md') continue;
      const path = join(dir, entry.name);
      const destination = join(output, relative(source, path));
      if (entry.isDirectory()) {
        mkdirSync(destination, { recursive: true });
        copyDirectory(path);
      } else if (extname(path) === '.html') {
        const html = readFileSync(path, 'utf8').replace(/(\s(?:src|href|poster)\s*=\s*)(["'])([^"']*)\2/gi,
          (_, attr, quote, url) => attr + quote + rewrite(url, path, destination) + quote);
        writeFileSync(destination, html);
      } else {
        // Old page loads and the explorer's live catalog poll use the stable URLs.
        cpSync(path, destination);
      }
    }
  }
  copyDirectory(source);
  writeFileSync(join(output, '_headers'), [
    '/*', '  Cache-Control: public, no-cache, no-transform',
    '/' + prefix + '/*', '  ! Cache-Control', '  Cache-Control: public, max-age=31536000, immutable, no-transform', '',
  ].join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (!process.argv[2]) throw Error('Supply an empty publish directory.');
  packageSite(website, resolve(process.argv[2]));
}
