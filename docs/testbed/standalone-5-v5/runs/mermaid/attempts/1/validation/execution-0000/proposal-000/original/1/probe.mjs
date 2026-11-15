import { resolve, sep } from 'node:path';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const target = resolve(process.argv[2]);
const label = Array(16).fill('WWWW').join(' ') + 'W';
let deadline;
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const path = resolve(target, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(target + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(path);
    res.writeHead(200, {'Content-Type': path.endsWith('.js') || path.endsWith('.mjs') ? 'text/javascript' : path.endsWith('.html') ? 'text/html' : 'application/octet-stream'}).end(data);
  } catch { res.writeHead(404).end(); }
});
let browser;
let result;
try {
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'], timeout:9000});
  const page = await browser.newPage({viewport:{width:2400,height:1100}});
  const response = await page.goto('http://127.0.0.1:' + server.address().port, {timeout:7000});
  if (!response?.ok()) result = {status:'fail',detail:'Root index.html did not load'};
  else result = await Promise.race([page.evaluate(async label => {
    if (!window.mermaid?.render || !window.mermaid?.initialize) return {status:'fail',detail:'Missing public Mermaid API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const measure = async (id, note) => {
      let rendered;
      try { rendered = await window.mermaid.render(id, 'sequenceDiagram\nparticipant A\nparticipant B\nA->>B: Ready\nNote right of B: ' + note); }
      catch (error) { return {error:String(error)}; }
      const host = document.createElement('div');
      document.body.append(host);
      host.innerHTML = rendered.svg;
      const svg = host.querySelector('svg');
      if (!svg) return {error:'No SVG'};
      await document.fonts.ready;
      const walker = document.createTreeWalker(svg, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          return node.parentElement.closest('style,script,title,desc,defs') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
      });
      const bounds = [];
      let node;
      let found = '';
      while ((node = walker.nextNode())) {
        const value = node.textContent.trim();
        if (!value || !note.includes(value)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const box = range.getBoundingClientRect();
        if (box.width && box.height) { bounds.push([box.left,box.right]); found += value; }
      }
      const box = svg.getBoundingClientRect();
      host.remove();
      return {viewport:[box.left,box.right], bounds, measured:found.replace(/\s/g,'') === note.replace(/\s/g,'')};
    };
    const control = await measure('short-right-note', 'Okay');
    const wide = await measure('long-right-note', label);
    const detail = JSON.stringify({control, wide});
    if (control.error || wide.error) return {status:'fail',detail};
    const clipped = ({measured,bounds,viewport}) => measured && bounds.some(([left,right]) => left < viewport[0]-1 || right > viewport[1]+1);
    return {status:clipped(control) || clipped(wide) ? 'fail' : 'pass',detail};
  }, label), new Promise((_, reject) => {
    deadline = setTimeout(() => reject(new Error("Browser evaluation timed out")), 7000);
  })]);
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try { await browser?.close(); } catch {}
  server.closeAllConnections();
  await new Promise(ok => server.close(ok));
  clearTimeout(deadline);
}
console.log(JSON.stringify(result));
