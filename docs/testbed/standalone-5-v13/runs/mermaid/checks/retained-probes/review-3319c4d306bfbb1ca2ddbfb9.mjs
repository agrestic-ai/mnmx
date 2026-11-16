import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
const root = resolve(process.argv[2]);
let browser, server;
let result;
const timer = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 25 seconds'}));
  process.exit(0);
}, 25000);
try {
  await readFile(resolve(root,'index.html'));
  server = createServer(async (req,res) => {
    try {
      const path = resolve(root, '.' + new URL(req.url,'http://localhost').pathname);
      const file = path === root ? resolve(root,'index.html') : path;
      if (!file.startsWith(root+sep)) {res.writeHead(403).end();return;}
      const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
      res.end(await readFile(file).then(buffer => {
        res.setHeader('Content-Type',types[extname(file)] || 'application/octet-stream');
        return buffer;
      }));
    } catch {res.writeHead(404).end();}
  });
  await new Promise((ok,fail) => server.once('error',fail).listen(0,'127.0.0.1',ok));
  process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:7000});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port,{timeout:7000});
  result = await page.evaluate(async () => {
    if (!window.mermaid?.initialize || !window.mermaid?.render) return {status:'fail',detail:'Missing Mermaid API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const checks = [];
    for (const [i,label] of ['Wait then go','Wait; then go'].entries()) {
      let rendered;
      try {
        rendered = await window.mermaid.render('decision'+i,'flowchart LR\nA{"'+label+'"} --> B[Done]');
      } catch (error) {
        checks.push({label,rejected:String(error)});
        continue;
      }
      const host = document.createElement('div');
      document.body.append(host);
      host.innerHTML = rendered.svg;
      const labels = Array.from(host.querySelectorAll('svg text, svg foreignObject'), node => node.textContent.trim());
      checks.push({label,labels,ok:labels.includes(label)&&labels.includes('Done')});
      host.remove();
    }
    return {status:checks.every(check => check.ok)?'pass':'fail',detail:JSON.stringify(checks)};
  });
} catch (error) {
  result = {status:!server && error.code==='ENOENT'?'fail':'infrastructure',detail:String(error)};
} finally {
  try {await browser?.close();}
  finally {if (server) {server.closeAllConnections(); await new Promise(ok => server.close(ok));}}
  clearTimeout(timer);
}
console.log(JSON.stringify(result));
