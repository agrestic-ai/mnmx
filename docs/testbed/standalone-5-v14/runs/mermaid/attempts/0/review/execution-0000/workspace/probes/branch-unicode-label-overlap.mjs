import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const root = resolve(process.argv[2]);
let browser;
let server;
let result;
try {
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root + sep)) return res.writeHead(403).end();
      const data = await readFile(file);
      res.setHeader('Content-Type', /\.m?js$/.test(file) ? 'text/javascript' : 'text/html');
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', ok);
  });
  browser = await chromium.launch({ timeout: 10000, args: ['--no-sandbox', '--single-process', '--no-zygote'] });
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 } });
  const response = await page.goto('http://127.0.0.1:' + server.address().port, { timeout: 5000 });
  if (response.status() === 404) {
    result = { status: 'fail', detail: 'Root index.html returned 404' };
  } else {
    result = await page.evaluate(async () => {
      if (!window.mermaid?.initialize || !window.mermaid?.render) return { status: 'fail', detail: 'Missing public Mermaid API' };
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false });
      const cases = [['Draft', 'Review'], ['漢'.repeat(24), '字'.repeat(24)]];
      const evidence = [];
      for (const [i, [left, right]] of cases.entries()) {
        const source = `flowchart TB\nA[Start] --> B[${left}]\nA --> C[${right}]\nB --> D[Done]\nC --> D`;
        const outcome = await Promise.race([
          mermaid.render('unicodeReview' + i, source).then(value => ({ value }), error => ({ rejection: String(error) })),
          new Promise(resolve => setTimeout(() => resolve({ timeout: true }), 5000))
        ]);
        if (outcome.timeout) return { status: 'infrastructure', detail: 'Timed out waiting for render' };
        if (outcome.rejection) return { status: 'fail', detail: JSON.stringify({ source, rejection: outcome.rejection }) };
        const host = document.createElement('div');
        host.innerHTML = outcome.value.svg;
        document.body.replaceChildren(host);
        const rects = label => {
          const elements = [...host.querySelectorAll('text')];
          const exact = elements.filter(e => e.textContent.trim() === label);
          const matching = exact.length ? exact : elements.filter(e => e.textContent.trim() && label.startsWith(e.textContent.trim()));
          if (!exact.length && matching.map(e => e.textContent.trim()).join('') !== label) return [];
          return matching.map(e => e.getBoundingClientRect().toJSON());
        };
        const a = rects(left), b = rects(right);
        const overlap = a.some(x => b.some(y => Math.min(x.right,y.right)-Math.max(x.left,y.left)>1 &&
          Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1));
        evidence.push({ labels: [left,right], a: a.map(({left,right,top,bottom})=>[left,right,top,bottom]),
          b: b.map(({left,right,top,bottom})=>[left,right,top,bottom]), overlap });
        if (!a.length || !b.length || overlap) return {status:'fail', detail:JSON.stringify(evidence)};
      }
      return {status:'pass', detail:JSON.stringify(evidence)};
    });
  }
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  try {
    await browser?.close();
  } finally {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
}
console.log(JSON.stringify(result));
