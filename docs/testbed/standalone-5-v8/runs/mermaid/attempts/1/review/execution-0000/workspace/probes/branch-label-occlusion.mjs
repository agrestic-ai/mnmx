import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const target = process.argv[2];
process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = path === '/' ? 'index.html' : path.slice(1);
    res.setHeader('Content-Type', /\.m?js$/.test(file) ? 'text/javascript' :
      file.endsWith('.css') ? 'text/css' : 'text/html');
    res.end(await readFile(join(target, file)));
  } catch {
    res.writeHead(404).end();
  }
});
let browser;
let result;
let deadline;
try {
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page = await browser.newPage({viewport:{width:1400,height:1000}});
  const response = await page.goto('http://127.0.0.1:' + server.address().port, {timeout:8000});
  if (!response.ok()) {
    result = {status:'fail',detail:'Root index.html returned HTTP ' + response.status()};
  } else {
    const evaluation = page.evaluate(async () => {
      if (!window.mermaid?.initialize || !window.mermaid?.render) {
        return {status:'fail',detail:'Missing window.mermaid API'};
      }
      mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      const base = 'flowchart LR\nA[Start] --> B[Middle]\nA --> C[Other]\nB --> D[Finish]\nC --> D';
      async function measure(id, source) {
        let svg;
        try {
          ({svg} = await mermaid.render(id, source));
        } catch (error) {
          return {renderError:String(error)};
        }
        const host = document.createElement('div');
        document.body.replaceChildren(host);
        host.innerHTML = svg;
        const candidates = [...host.querySelectorAll('text, foreignObject')];
        const label = candidates.find(el => el.textContent.trim() === 'Shortcut');
        const nodes = ['Start','Middle','Other','Finish'].filter(name =>
          candidates.some(el => el.textContent.trim() === name));
        if (!label) return {nodes,labelPresent:false};
        const r = label.getBoundingClientRect();
        let exposed = 0;
        const foreground = {};
        for (let row = 1; row <= 9; row++) {
          for (let col = 1; col <= 19; col++) {
            const top = document.elementFromPoint(r.left + r.width * col / 20,
              r.top + r.height * row / 10);
            if (top && label.contains(top)) exposed++;
            const tag = top?.localName ?? 'none';
            foreground[tag] = (foreground[tag] ?? 0) + 1;
          }
        }
        return {nodes,labelPresent:true,exposed,foreground};
      }
      const control = await measure('branch-control', base.replace('A[Start] --> B','A[Start] -->|Shortcut| B'));
      const shortcut = await measure('branch-shortcut', base + '\nA -->|Shortcut| D');
      const ok = item => item.nodes?.length === 4 && item.exposed > 0;
      return {status:ok(control) && ok(shortcut) ? 'pass' : 'fail',
        detail:JSON.stringify({control,shortcut})};
    });
    const timeout = new Promise((_, reject) => {
      deadline = setTimeout(() => reject(new Error('Browser evaluation exceeded 8 seconds')), 8000);
    });
    result = await Promise.race([evaluation, timeout]);
  }
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try {
    await browser?.close();
  } finally {
    server.closeAllConnections();
    if (server.listening) await new Promise(resolve => server.close(resolve));
    clearTimeout(deadline);
  }
}
console.log(JSON.stringify(result));
