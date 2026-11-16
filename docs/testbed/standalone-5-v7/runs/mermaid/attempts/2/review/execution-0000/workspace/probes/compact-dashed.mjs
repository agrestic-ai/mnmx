import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
const root = resolve(process.argv[2]);
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const content = await readFile(file);
    res.setHeader('Content-Type', ({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'})[extname(file)] || 'application/octet-stream');
    res.end(content);
  } catch { res.writeHead(404).end(); }
});
let browser;
let result;
const timeout = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 35 seconds'}));
  process.exit(1);
},35000);
try {
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((resolve, reject) => {
    server.once('error',reject);
    server.listen(0,'127.0.0.1',resolve);
  });
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
  const page = await browser.newPage();
  const response = await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:10000});
  if (!response.ok()) result = {status:'fail',detail:'Root entrypoint HTTP '+response.status()};
  else result = await page.evaluate(async () => {
    if (!window.mermaid?.render || !window.mermaid?.initialize) return {status:'fail',detail:'Missing Mermaid public API'};
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const rows = [];
    for (const arrow of ['->>','-->>']) {
      const source = ['sequenceDiagram','participant A as Sender','participant B as Receiver','A'+arrow+'B: Dispatch'].join('\n');
      let rendered;
      try { rendered = await mermaid.render('probe'+rows.length,source); }
      catch (error) { return {status:'fail',detail:source+' rejected: '+String(error)}; }
      const host = document.createElement('div');
      document.body.append(host);
      host.innerHTML = rendered.svg;
      const svg = host.querySelector('svg');
      const labels = [...host.querySelectorAll('text, foreignObject')].map(el=>el.textContent.trim());
      const dashedArrows = [...host.querySelectorAll('line,path,polyline')].filter(el=>{
        const style = getComputedStyle(el);
        return style.markerEnd !== 'none' && style.strokeDasharray !== 'none';
      }).length;
      rows.push({source,labels,dashedArrows,svg:!!svg});
      host.remove();
    }
    const ok = rows.every(row=>row.svg && ['Sender','Receiver','Dispatch'].every(label=>row.labels.includes(label)))
      && rows[0].dashedArrows === 0 && rows[1].dashedArrows > 0;
    return {status:ok?'pass':'fail',detail:JSON.stringify(rows)};
  });
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try { await browser?.close(); }
  finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(result));
