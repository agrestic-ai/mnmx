import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const target = resolve(process.argv[2]);
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(target, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(target + sep)) { res.writeHead(403).end(); return; }
    const type = { html:'text/html', js:'text/javascript', mjs:'text/javascript', css:'text/css', json:'application/json' }[file.split('.').pop()];
    res.setHeader('Content-Type', type || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
let browser;
let result;
const timeout = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 30 seconds'}));
  process.exit(1);
}, 30000);
async function run() {
  try { await stat(resolve(target, 'index.html')); }
  catch (error) {
    if (error.code === 'ENOENT') return {status:'fail',detail:'Missing root index.html'};
    throw error;
  }
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port, {timeout:8000});
  const observations = await page.evaluate(async () => {
    if (typeof window.mermaid?.initialize !== 'function' || typeof window.mermaid?.render !== 'function') return {missingApi:true};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const cases = ['Ready for handoff', 'Ready ->> next: handoff'];
    const observed = [];
    for (const [index, label] of cases.entries()) {
      const source = ['sequenceDiagram','participant A as Sender','participant B as Receiver','Note right of A: ' + label,'A->>B: Deliver'].join('\n');
      let rendered;
      try { rendered = await window.mermaid.render('noteExample' + index, source); }
      catch (error) { observed.push({label,error:String(error)}); continue; }
      document.body.innerHTML = rendered.svg;
      const svg = document.querySelector('svg');
      const renderedText = [...(svg?.querySelectorAll('text') || [])].filter(element => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility === 'visible';
      }).map(element => element.textContent.trim());
      observed.push({label,renderedText,ok:renderedText.includes(label) && renderedText.includes('Deliver') && renderedText.includes('Sender') && renderedText.includes('Receiver')});
    }
    return observed;
  });
  return {status:Array.isArray(observations) && observations.every(item => item.ok) ? 'pass':'fail',detail:JSON.stringify(observations)};
}
try { result = await run(); }
catch (error) { result = {status:'infrastructure',detail:String(error)}; }
finally {
  try { await browser?.close(); }
  finally {
    server.closeAllConnections();
    if (server.listening) await new Promise(done => server.close(done));
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(result));
