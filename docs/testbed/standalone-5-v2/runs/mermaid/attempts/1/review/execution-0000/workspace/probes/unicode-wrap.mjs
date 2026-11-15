import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const target=resolve(process.argv[2]);
let browser, server;
const timeout=setTimeout(()=>{ void (async()=>{ try {await browser?.close();} finally {server?.closeAllConnections(); server?.close();} })(); },20000);
let status='infrastructure', detail;
try {
  try { await stat(resolve(target,'index.html')); } catch(e) { if(e.code==='ENOENT') {status='fail';} throw e; }
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server=createServer(async(req,res)=>{
    try {
      const path=resolve(target,'.'+new URL(req.url,'http://localhost').pathname);
      if(!path.startsWith(target+sep)){res.writeHead(403).end();return;}
      const data=await readFile(path);
      res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'})[extname(path)]||'application/octet-stream');
      res.end(data);
    } catch {res.writeHead(404).end();}
  });
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  browser=await chromium.launch({timeout:8000,args:['--no-sandbox','--single-process','--no-zygote']});
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:6000});
  const result=await page.evaluate(async ()=>{
    if(typeof window.mermaid?.initialize!=='function'||typeof window.mermaid?.render!=='function') return {status:'fail',detail:'Missing Mermaid public API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    let i=0;
    async function render(source) {
      let result;
      try { result=await window.mermaid.render('review'+ ++i,source); } catch(e){return {error:String(e).split('\n')[0]};}
      const host=document.createElement('div');
      document.body.append(host);
      host.innerHTML=result.svg;
      const svg=host.querySelector('svg');
      if(!svg)return {error:'Missing SVG'};
      const viewport=svg.getBoundingClientRect();
      const labels=[...svg.querySelectorAll('text')].map(t=>{
        const r=t.getBoundingClientRect();
        const walker=document.createTreeWalker(t,NodeFilter.SHOW_TEXT);
        const chunks=[];
        while(walker.nextNode())chunks.push(walker.currentNode.data);
        return {text:t.textContent,chunks,left:r.left-viewport.left,right:r.right-viewport.left,top:r.top-viewport.top,bottom:r.bottom-viewport.top};
      });
      host.remove();
      return {labels,width:viewport.width,height:viewport.height};
    }
    const result=(ok,detail)=>({status:ok?'pass':'fail',detail});

    const diagram=label=>'flowchart LR\nA["'+label+'"] --> B[Done]';
    const control=await render(diagram('Go😀'));
    if(!control.labels?.some(t=>t.chunks.some(chunk=>chunk.includes('😀')))||!control.labels.some(t=>t.text==='Done'))
      return result(false,'Short emoji control: '+JSON.stringify(control));
    const label='x'.repeat(23)+'😀'+'x'.repeat(20);
    const actual=await render(diagram(label));
    const rendered=actual.labels?.find(t=>t.text.replace(/\s/g,'')===label);
    return result(rendered?.chunks.some(chunk=>chunk.includes('😀')),
      'Short emoji control rendered. Long label text chunks: '+JSON.stringify(rendered?.chunks??actual));
  });
  ({status,detail}=result);
} catch(e) {detail=String(e);} finally {
  if(browser)await browser.close();
  if(server?.listening)await new Promise(ok=>server.close(ok));
  clearTimeout(timeout);
}
console.log(JSON.stringify({status,detail}));
