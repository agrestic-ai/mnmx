import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
let server, browser;
let result;
const timer = setTimeout(() => {
  process.stdout.write(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 25 seconds'})+'\n');
  process.exit(1);
}, 25000);
try {
  const root = resolve(process.argv[2]);
  server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (!path.startsWith(root + sep)) { res.writeHead(404).end(); return; }
      const body = await readFile(path);
      res.setHeader('Content-Type', path.endsWith('.html') ? 'text/html' : path.endsWith('.js') || path.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream');
      res.end(body);
    } catch (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page = await browser.newPage({viewport:{width:1600,height:1000}});
  const response = await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', {timeout:8000});
  if (response.status() === 404) result = {status:'fail',detail:'Root index.html returned 404'};
  else if (!response.ok()) throw Error('Static server HTTP ' + response.status());
  else result = await page.evaluate(async () => {
    if (!window.mermaid?.render || !window.mermaid?.initialize) return {status:'fail',detail:'Missing public Mermaid API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const sample = async (id, label) => {
      let svg;
      try {
        ({svg} = await window.mermaid.render(id, 'sequenceDiagram\nparticipant A as Worker\nA->>A: ' + label));
      } catch (error) {
        return {error:String(error)};
      }
      const host = document.createElement('div');
      host.innerHTML = svg;
      document.body.append(host);
      try {
        const image = host.querySelector('svg');
        if (!image) return {error:'Missing SVG'};
        const element = [...image.querySelectorAll('text')].find(node => node.textContent.replace(/\s/g,'') === label.replace(/\s/g,''));
        if (!element) return {error:'Message text missing'};
        const view = image.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        return {viewport:[view.left,view.right,view.top,view.bottom],bounds:[box.left,box.right,box.top,box.bottom],visible:box.width>0 && box.height>0 && box.left>=view.left-1 && box.right<=view.right+1 && box.top>=view.top-1 && box.bottom<=view.bottom+1};
      } finally { host.remove(); }
    };
    const control = await sample('shortSelf', 'Work');
    const wide = control.visible ? await sample('wideSelf', 'W'.repeat(24)) : null;
    return {status:control.visible && wide?.visible ? 'pass':'fail', detail:JSON.stringify({control,wide})};
  });
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try {
    await browser?.close();
  } finally {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise(ok => server.close(ok));
    }
    clearTimeout(timer);
  }
}
console.log(JSON.stringify(result));
