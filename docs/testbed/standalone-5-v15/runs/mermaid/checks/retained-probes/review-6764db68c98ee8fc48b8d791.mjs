import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
const target = resolve(process.argv[2]);
let server, browser, result;
const deadline = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe timed out'}));
  process.exit(1);
}, 25000).unref();
try {
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server = createServer(async (req,res) => {
    try {
      const pathname = new URL(req.url,'http://localhost').pathname;
      const name = pathname === '/' ? 'index.html' : pathname.slice(1);
      const file = resolve(target, name);
      if (!file.startsWith(target + '/')) { res.writeHead(403).end(); return; }
      const data = await readFile(file);
      res.writeHead(200, {'Content-Type': /\.m?js$/.test(name) ? 'text/javascript' : /\.html$/.test(name) ? 'text/html' : 'application/octet-stream'}).end(data);
    } catch {res.writeHead(404).end();}
  });
  await new Promise((resolve,reject) => {server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  browser = await chromium.launch({timeout:8000,args:['--no-sandbox','--single-process','--no-zygote']});
  const page = await browser.newPage({viewport:{width:1600,height:1000}});
  const response = await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:8000});
  if (!response?.ok()) result={status:'fail',detail:'Root index.html returned '+response?.status()};
  else {
    result=await page.evaluate(async () => {
      if (!window.mermaid?.render || !window.mermaid?.initialize) return {status:'fail',detail:'Missing window.mermaid API'};
      await mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      async function measure(label,id) {
        const source = 'sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nA->>B: Deliver\nNote right of B: '+label;
        let rendered;
        try {rendered=await mermaid.render(id,source);} catch(e) {return {error:String(e)};}
        const host=document.createElement('div');
        host.innerHTML=rendered.svg;
        document.body.append(host);
        try {
          const svg=host.querySelector('svg');
          if (!svg) return {error:'Missing SVG'};
          const rect=svg.getBoundingClientRect();
          const parts=[...svg.querySelectorAll('text')].flatMap(e=>e.querySelector('tspan')?[...e.querySelectorAll('tspan')].filter(t=>!t.querySelector('tspan')):[e]);
          const chunks=parts.filter(e=>e.textContent.trim() && label.includes(e.textContent.trim()));
          const text=chunks.map(e=>e.textContent).join('').replace(/\s/g,'');
          const bounds=chunks.map(e=>{const b=e.getBoundingClientRect();return [b.left,b.right,b.top,b.bottom];});
          return {label,text,viewport:[rect.left,rect.right,rect.top,rect.bottom],bounds,visible:text===label.replace(/\s/g,'')&&bounds.every(([l,r,t,b])=>l>=rect.left-1&&r<=rect.right+1&&t>=rect.top-1&&b<=rect.bottom+1)};
        } finally {host.remove();}
      }
      const control=await measure('Ready','control');
      const wide=await measure('W'.repeat(27)+' '+'W'.repeat(27)+' '+'W'.repeat(24),'wide');
      return {status:control.visible&&wide.visible?'pass':'fail',detail:JSON.stringify({control,wide})};
    });
  }
} catch (e) {result={status:'infrastructure',detail:String(e)};}
finally {
  try {await browser?.close();} finally {if(server?.listening){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}clearTimeout(deadline);}
}
console.log(JSON.stringify(result));
