import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';

async function probe() {
  const root = resolve(process.argv[2]);
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  const server = createServer(async (req,res) => {
    try {
      const route = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const file = resolve(root, '.' + (route === '/' ? '/index.html' : route));
      if (!file.startsWith(root + sep)) return res.writeHead(403).end();
      const data = await readFile(file);
      const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'text/javascript';
      res.writeHead(200, {'Content-Type': type + '; charset=utf-8'}).end(data);
    } catch (e) {
      res.writeHead(e.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  let browser;
  try {
    await new Promise((ok,bad) => {
      server.once('error',bad);
      server.listen(0,'127.0.0.1',ok);
    });
    const url = 'http://127.0.0.1:' + server.address().port;
    const entry = await fetch(url, {signal: AbortSignal.timeout(5000)});
    await entry.arrayBuffer();
    if (entry.status === 404) return {status:'fail',detail:'Root index.html returned HTTP 404'};
    if (!entry.ok) throw Error('Static server returned HTTP ' + entry.status);
    browser = await chromium.launch({args:['--no-sandbox','--no-zygote'],timeout:10000});
    const page = await browser.newPage();
    await page.goto(url,{timeout:10000});
    return await page.evaluate(async () => {
      const api = window.mermaid;
      const fail = detail => ({status:'fail',detail});
      if (typeof api?.render !== 'function' || typeof api?.initialize !== 'function') return fail('Public Mermaid API missing');
      api.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      const label = 'a'.repeat(23) + '🌻garden';
      const source = 'flowchart LR\nA["' + label + '"] --> B[Finish]';
      let result;
      let timer;
      try {
        result = await Promise.race([
          api.render('unicodeNode', source),
          new Promise((_,reject) => {timer = setTimeout(() => reject(Error('Render timed out')),8000);})
        ]);
      } catch (e) {
        return fail('Render rejected for the quoted Unicode label: ' + String(e));
      } finally {
        clearTimeout(timer);
      }
      const host = document.createElement('div');
      host.innerHTML = result.svg;
      document.body.append(host);
      const svg = host.querySelector('svg');
      if (!svg) return fail('No SVG rendered');
      const labels = [...svg.querySelectorAll('text, foreignObject')].map(node => node.textContent);
      if (!labels.some(s => s.includes('🌻'))) {
        const units = labels.map(s => Array.from(s, c => 'U+' + c.codePointAt(0).toString(16)).join(' '));
        return fail('Sunflower glyph absent from the mounted SVG label. Text code points: ' + JSON.stringify(units));
      }
      return {status:'pass',detail:'Mounted SVG has the intact U+1F33B sunflower in its label text'};
    });
  } finally {
    try {await browser?.close();}
    finally {
      server.closeAllConnections();
      if (server.listening) await new Promise(ok => server.close(ok));
    }
  }
}

try {
  console.log(JSON.stringify(await probe()));
} catch (e) {
  console.error(e);
  console.log(JSON.stringify({status:'infrastructure',detail:String(e).split('\n')[0]}));
}
