import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
let browser, server, result;
const root = resolve(process.argv[2]);
const report = (status, detail) => ({status, detail});
let timeout;
try {
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
      const file = path === root ? resolve(root, 'index.html') : path;
      if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
      const mime = file.endsWith('.mjs') || file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream';
      const body = await readFile(file);
      res.writeHead(200, {'Content-Type': mime}).end(body);
    } catch (e) {
      if (!res.headersSent) res.writeHead(e.code === 'ENOENT' ? 404 : 500);
      res.end();
    }
  });
  await new Promise((ok, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', ok); });
  browser = await chromium.launch({timeout: 8000, args:['--no-sandbox','--single-process','--no-zygote']});
  const page = await browser.newPage({viewport:{width:2100,height:1100}});
  const response = await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', {timeout:8000});
  if (response.status() === 404) result = report('fail', 'Missing root index.html');
  else if (!response.ok()) result = report('infrastructure', 'HTTP ' + response.status());
  else {
    const evaluation = page.evaluate(async () => {
      if (!window.mermaid?.render || !window.mermaid?.initialize) return {missing:true};
      window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      const cases = [];
      for (const label of ['Retry handoff', Array(8).fill('漢字漢字漢字漢字漢').join(' ')]) {
        let svg;
        try {
          ({svg} = await window.mermaid.render('loop-' + cases.length, 'sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nloop ' + label + '\nA->>B: Deliver\nend'));
        } catch (error) {
          cases.push({label, error:String(error)});
          continue;
        }
        const mount = document.createElement('div');
        mount.innerHTML = svg;
        document.body.append(mount);
        const diagram = mount.querySelector('svg');
        if (!diagram) { cases.push({label, error:'No SVG'}); mount.remove(); continue; }
        const rect = diagram.getBoundingClientRect();
        const bounds = box => [box.left, box.top, box.right, box.bottom].map(n => Math.round(n * 100) / 100);
        const texts = [...diagram.querySelectorAll('text, foreignObject')];
        const compact = s => s.replace(/\s+/g, '');
        const matches = texts.filter(el => compact(el.textContent).includes(compact(label)));
        const fragments = matches.length ? matches.flatMap(el => {
          const children = [...el.querySelectorAll('tspan')].filter(child => !child.querySelector('tspan'));
          return children.length ? children : [el];
        }) : texts.filter(el => /漢|字/.test(el.textContent));
        const preserved = matches.length > 0 || compact(fragments.map(el => el.textContent).join('')).includes(compact(label));
        const boxes = fragments.map(el => el.getBoundingClientRect());
        const visible = preserved && boxes.length > 0 && boxes.every(b => b.width > 0 && b.height > 0 && b.left >= rect.left-1 && b.right <= rect.right+1 && b.top >= rect.top-1 && b.bottom <= rect.bottom+1);
        cases.push({label, length:[...label].length, visible, message:texts.some(el => el.textContent.includes('Deliver')), viewport:bounds(rect), bounds:boxes.map(bounds)});
        mount.remove();
      }
      return cases;
    });
    const measurements = await Promise.race([evaluation, new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Browser evaluation exceeded 8 seconds')), 8000);
    })]);
    result = report(!measurements.missing && measurements.every(c => c.visible && c.message) ? 'pass' : 'fail', JSON.stringify(measurements));
  }
} catch (error) {
  result = report('infrastructure', String(error));
} finally {
  try { await browser?.close(); } finally {
    if (server?.listening) await new Promise(ok => { server.close(ok); server.closeAllConnections(); });
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(result));
