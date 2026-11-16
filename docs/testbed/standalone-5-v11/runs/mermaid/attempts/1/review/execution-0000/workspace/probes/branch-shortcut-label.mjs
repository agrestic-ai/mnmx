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
      async function measure(shortcut,id) {
        const source = ['flowchart LR','A[Start] --> B[Checkpoint]',shortcut ? 'B --> C[Decide]\nA -->|Bypass| C' : 'B -->|Bypass| C[Decide]','C -->|Left| D[Alpha]',
          'C -->|Right| E[Beta]','D --> F[Finish]','E --> F'].join('\n');
        let rendered;
        try {rendered=await mermaid.render(id,source);} catch(e) {return {error:String(e)};}
        const host=document.createElement('div');
        host.innerHTML=rendered.svg;
        document.body.append(host);
        try {
          const svg=host.querySelector('svg');
          if (!svg) return {error:'Missing SVG'};
          function labelElement(label) {
            return [...svg.querySelectorAll('text, foreignObject *')].reverse().find(e=>e.textContent.trim()===label);
          }
          const edge=labelElement('Bypass'), node=labelElement('Checkpoint');
          const box=e=>{if(!e)return null;const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom];};
          const bounds=box(edge);
          const cover=bounds&&[...svg.querySelectorAll('rect')].find(rect=>{
            if (!(edge.compareDocumentPosition(rect)&Node.DOCUMENT_POSITION_FOLLOWING)) return false;
            if (rect.closest('defs,clipPath,mask,marker,pattern')) return false;
            const style=getComputedStyle(rect);
            if (!/^rgb\(/.test(style.fill)||Number(style.fillOpacity)!==1||Number(style.opacity)!==1||style.visibility!=='visible') return false;
            const [l,t,r,b]=box(rect);
            return l<bounds[0]-5&&t<bounds[1]-5&&r>bounds[2]+5&&b>bounds[3]+5;
          });
          return {edge:bounds,node:box(node),cover:box(cover)};
        } finally {host.remove();}
      }
      const control=await measure(false,'control');
      const shortcut=await measure(true,'shortcut');
      const visible=e=>e.edge&&e.node&&!e.cover;
      return {status:visible(control)&&visible(shortcut)?'pass':'fail',detail:JSON.stringify({control,shortcut})};
    });
  }
} catch (e) {result={status:'infrastructure',detail:String(e)};}
finally {
  try {await browser?.close();} finally {if(server?.listening){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}clearTimeout(deadline);}
}
console.log(JSON.stringify(result));
