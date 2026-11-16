import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, sep} from 'node:path';

const timeout = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 25 seconds'}));
  process.exit(1);
}, 25000);
let server, browser, result;
try {
  const root = resolve(process.argv[2]);
  server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(new URL(req.url,'http://localhost').pathname));
      if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
      const file = path === root ? resolve(root, 'index.html') : path;
      const bytes = await readFile(file);
      res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') || file.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream');
      res.end(bytes);
    } catch(err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ok);
  });
  process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:9000});
  const page = await browser.newPage();
  const response = await page.goto('http://127.0.0.1:' + server.address().port, {timeout:7000});
  if (!response?.ok()) {
    result = {status:response?.status() === 404 ? 'fail' : 'infrastructure',detail:'Root HTTP status ' + response?.status()};
  } else {
    result = await page.evaluate(async () => {
      const api = window.mermaid;
      if (typeof api?.initialize !== 'function' || typeof api?.render !== 'function') return {status:'fail',detail:'Public API missing'};
      api.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      const valid = 'flowchart LR\nA["Start"] --> B["Finish"]';
      const invalid = 'flowchart LR\nA["Start"}["Extra"] --> B["Finish"]';
      let control;
      try { control = await api.render('control',valid); }
      catch (err) { return {status:'fail',detail:'Valid quoted control failed: ' + String(err)}; }
      if (typeof control?.svg !== 'string') return {status:'fail',detail:'Quoted control returned no SVG text'};
      const doc = new DOMParser().parseFromString(control.svg,'image/svg+xml');
      const labels = doc.documentElement.textContent;
      if (doc.documentElement.localName !== 'svg' || !labels.includes('Start') || !labels.includes('Finish')) {
        return {status:'fail',detail:'Valid quoted two-node control did not render both labels'};
      }
      // Call outside the rejection handler to distinguish sync throws.
      let pending;
      try { pending = api.render('malformed',invalid); }
      catch (err) { return {status:'fail',detail:'Malformed input threw synchronously: ' + String(err)}; }
      if (typeof pending?.then !== 'function') return {status:'fail',detail:'Malformed render did not return a promise'};
      let rendered;
      try { rendered = await pending; }
      catch { return {status:'pass',detail:'Quoted control rendered Start and Finish. Malformed A["Start"}["Extra"] rejected asynchronously.'}; }
      if (typeof rendered?.svg !== 'string') return {status:'fail',detail:'Malformed render resolved without SVG text'};
      const malformed = new DOMParser().parseFromString(rendered.svg,'image/svg+xml');
      return {status:'fail',detail:'Quoted control rendered. Malformed A["Start"}["Extra"] resolved with SVG text: ' + malformed.documentElement.textContent.trim()};
    });
  }
} catch (err) {
  result = {status:'infrastructure',detail:String(err)};
} finally {
  try { await browser?.close(); } finally {
    if (server?.listening) await new Promise(done => server.close(done));
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(result));
