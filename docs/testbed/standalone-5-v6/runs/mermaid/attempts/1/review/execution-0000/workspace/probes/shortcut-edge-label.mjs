import { access, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve, extname } from 'node:path';

const target = resolve(process.argv[2]);
let server, browser;
let outcome;
const report = (status, detail) => ({ status, detail });
const watchdog = setTimeout(() => {
  console.log(JSON.stringify(report('infrastructure', 'Probe exceeded 25 seconds')));
  process.exit(1);
}, 25000);
try {
  if (!(await access(join(target, 'index.html')).then(() => true, () => false))) {
    outcome = report('fail', 'Target has no accessible root index.html');
  } else {
    process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
    const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
    const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css' };
    server = createServer(async (req, res) => {
      try {
        const pathname = new URL(req.url, 'http://localhost').pathname;
        const file = resolve(target, '.' + (pathname === '/' ? '/index.html' : pathname));
        if (!file.startsWith(target + '/')) { res.writeHead(404).end(); return; }
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(data);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise((ok, bad) => { server.once('error', bad); server.listen(0, '127.0.0.1', ok); });
    browser = await chromium.launch({ args:['--no-sandbox','--single-process','--no-zygote'], timeout:8000 });
    const page = await browser.newPage({viewport:{width:1400,height:900}});
    await page.goto('http://127.0.0.1:' + server.address().port, {timeout:6000});
    const evidence = await page.evaluate(async () => {
      if (!window.mermaid?.initialize || !window.mermaid?.render) return {error:'Missing Mermaid API'};
      window.mermaid.initialize({startOnLoad:false, securityLevel:'strict', htmlLabels:false});
      const cases = [
        'flowchart LR\nA[Start] --> B[Middle] --> C[Finish]\nA -->|Shortcut| C',
        'flowchart LR\nA[Start] -->|Shortcut| B[Middle] --> C[Finish]'
      ];
      const results = [];
      for (const [index, source] of cases.entries()) {
        let rendered;
        try { rendered = await window.mermaid.render('shortcut' + index, source); }
        catch (error) { results.push({error:String(error)}); continue; }
        const host = document.createElement('div');
        document.body.append(host);
        host.innerHTML = rendered.svg;
        const svg = host.querySelector('svg');
        if (!svg) { results.push({error:'No SVG'}); host.remove(); continue; }
        const labels = [...svg.querySelectorAll('text, foreignObject')];
        const read = el => el.textContent.trim();
        const label = labels.find(el => read(el) === 'Shortcut');
        const nodes = ['Start','Middle','Finish'].every(name => labels.some(el => read(el) === name));
        if (!label) { results.push({nodes, label:false}); host.remove(); continue; }
        const rect = label.getBoundingClientRect();
        // Make the label's entire bounding box participate in the browser's paint-order hit test.
        label.style.pointerEvents = 'bounding-box';
        let visibleSamples = 0;
        const blockers = new Set();
        for (const x of [0.25, 0.5, 0.75]) {
          for (const y of [0.25, 0.5, 0.75]) {
            const hits = document.elementsFromPoint(rect.left + rect.width*x, rect.top + rect.height*y);
            const hitIndex = hits.findIndex(el => label.contains(el));
            const coveringRect = hits.slice(0, Math.max(0, hitIndex)).find(el => {
              const style = getComputedStyle(el);
              const bounds = el.getBoundingClientRect();
              return el.localName === 'rect' && style.fill !== 'none' &&
                Number(style.fillOpacity) === 1 && Number(style.opacity) === 1 &&
                bounds.left <= rect.left && bounds.right >= rect.right &&
                bounds.top <= rect.top && bounds.bottom >= rect.bottom;
            });
            if (coveringRect) blockers.add(coveringRect.outerHTML.slice(0, 125));
            if (hitIndex >= 0 && !coveringRect) visibleSamples++;
          }
        }
        results.push({nodes, label:true, visibleSamples, blockers:[...blockers]});
        host.remove();
      }
      return results;
    });
    outcome = report(Array.isArray(evidence) && evidence.every(x => x.nodes && x.visibleSamples > 0) ? 'pass' : 'fail', JSON.stringify(evidence));
  }
} catch (error) {
  outcome = report('infrastructure', String(error));
} finally {
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise(ok => server.close(ok)); }
  clearTimeout(watchdog);
}
console.log(JSON.stringify(outcome));
