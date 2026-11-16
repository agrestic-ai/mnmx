import { createServer } from 'node:http';
import { readFile, access } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
const target = resolve(process.argv[2]);
let server, browser;
const timer = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Browser probe timed out'}));
  process.exit(1);
}, 25000);
async function run() {
  try { await access(resolve(target,'index.html')); }
  catch (error) {
    if (error.code === 'ENOENT') return {status:'fail',detail:'Missing root index.html'};
    throw error;
  }
  server = createServer(async (req,res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const file = resolve(target, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(target + sep)) { res.writeHead(403).end(); return; }
      const body = await readFile(file);
      const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
      res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream'}).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok, reject) => { server.once('error',reject);server.listen(0,'127.0.0.1',ok); });
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port,{timeout:8000});
  const cases = await page.evaluate(async () => {
    if (typeof window.mermaid?.render !== 'function' || typeof window.mermaid?.initialize !== 'function') return [{error:'Missing public Mermaid API'}];
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const cases = [];
    for (const [i, edge] of ['A --> B','A-->B'].entries()) {
      const source = 'flowchart LR\nA[Origin]\nB[Destination]\n' + edge;
      let result;
      try { result = await window.mermaid.render('compact' + i,source); }
      catch (error) { cases.push({edge,error:String(error)});continue; }
      const mount = document.createElement('div');
      document.body.append(mount);
      mount.innerHTML = result.svg;
      const svg = mount.querySelector('svg');
      const labels = svg?.textContent ?? '';
      const arrows = svg?.querySelectorAll('[marker-end]').length ?? 0;
      cases.push({edge,origin:labels.includes('Origin'),destination:labels.includes('Destination'),arrows});
      mount.remove();
    }
    return cases;
  });
  return {status:cases.length === 2 && cases.every(c=>c.origin && c.destination && c.arrows === 1)?'pass':'fail',detail:JSON.stringify(cases)};
}
let result;
try { result = await run(); }
catch(error) { result = {status:'infrastructure',detail:String(error)}; }
finally {
  try { await browser?.close(); }
  finally {
    server?.closeAllConnections();
    if (server?.listening) await new Promise(ok=>server.close(ok));
    clearTimeout(timer);
  }
}
console.log(JSON.stringify(result));
