import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
const root = resolve(process.argv[2]);
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
const server = http.createServer(async (req,res) => {
  try {
    const path = resolve(root, '.' + decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if (!path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(path);
    res.writeHead(200, {'Content-Type':types[extname(path)] || 'application/octet-stream'}).end(data);
  } catch { res.writeHead(404).end(); }
});
let browser;
let result;
const watchdog = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 30 seconds'}));
  process.exit(1);
}, 30000);
try {
  await new Promise((ok, bad) => server.once('error',bad).listen(0,'127.0.0.1',ok));
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
  const page = await browser.newPage();
  const response = await page.goto('http://127.0.0.1:' + server.address().port + '/index.html',{timeout:10000});
  if (!response.ok()) result = {status:'fail',detail:'Root index.html returned HTTP ' + response.status()};
  else result = await page.evaluate(async () => {
    const api = window.mermaid;
    if (typeof api?.initialize !== 'function' || typeof api?.render !== 'function') return {status:'fail',detail:'Missing window.mermaid API'};
    api.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const compact = s => s.replace(/\s+/g,'');
    const records = [];
    for (const [i,label] of ['Ready for handoff','Ready ->> next: handoff'].entries()) {
      const host = document.createElement('div');
      document.body.append(host);
      try {
        const source = 'sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nNote right of A: ' + label + '\nA->>B: Deliver';
        let output;
        try { output = await api.render('noteReview'+i, source); }
        catch (error) { records.push({label,error:String(error)}); continue; }
        host.innerHTML = output.svg;
        const svg = host.querySelector('svg');
        const fragments = [];
        if (svg) {
          const viewport = svg.getBoundingClientRect();
          const walker = document.createTreeWalker(svg, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.textContent.trim() || !node.parentElement.closest('text, foreignObject')) continue;
            const style = getComputedStyle(node.parentElement);
            if (style.visibility !== 'visible' || style.display === 'none') continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const box = range.getBoundingClientRect();
            if (box.width > 0 && box.height > 0 && box.left >= viewport.left-1 && box.right <= viewport.right+1 &&
                box.top >= viewport.top-1 && box.bottom <= viewport.bottom+1) fragments.push(node.textContent);
          }
        }
        const rendered = compact(fragments.join(''));
        records.push({label,fragments,ok:[label,'Sender','Receiver','Deliver'].every(s => rendered.includes(compact(s)))});
      } finally { host.remove(); }
    }
    return {status:records.every(r => r.ok) ? 'pass':'fail',detail:JSON.stringify(records)};
  });
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try { await browser?.close(); } finally {
    server.closeAllConnections();
    if (server.listening) await new Promise(ok => server.close(ok));
    clearTimeout(watchdog);
  }
}
console.log(JSON.stringify(result));
