import http from 'node:http';
import {createReadStream} from 'node:fs';
import {join,resolve,extname} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const target=resolve(process.argv[2]);
const server=http.createServer((req,res)=>{
  const path=resolve(target,'.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(target+'/')) {res.writeHead(404).end();return;}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'})[extname(path)]||'application/octet-stream');
  const stream=createReadStream(path);
  stream.on('error',()=>{res.writeHead(404).end();});
  stream.pipe(res);
});
let browser;
let result;
const deadline=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 30 seconds'}));process.exit(0);},30000);
try {
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
  const page=await browser.newPage();
  const response=await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:10000});
  const evidence=response?.ok()?await page.evaluate(async()=>{
    const api=window.mermaid;
    if(!api?.initialize||!api?.render)return {error:'Missing window.mermaid API'};
    api.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    async function inspect(id,arrow) {
      const source='sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nA'+arrow+'B: Receipt';
      let svg;
      try {({svg}=await api.render(id,source));}catch(error){return {error:String(error)};}
      const host=document.createElement('div');
      document.body.append(host);
      host.innerHTML=svg;
      const texts=[...host.querySelectorAll('text')].map(e=>e.textContent.trim());
      const arrows=[...host.querySelectorAll('[marker-end],[marker-start]')].filter(e=>e.getBBox().width>0).map(e=>getComputedStyle(e).strokeDasharray);
      host.remove();
      return {texts,arrows};
    }
    return {solid:await inspect('solidControl','->>'),dashed:await inspect('dashedCase','-->>')};
  }):{error:'index.html did not load'};
  const labels=e=>['Sender','Receiver','Receipt'].every(x=>e?.texts?.includes(x));
  const pass=labels(evidence.solid)&&labels(evidence.dashed)&&evidence.solid.arrows.length===1&&evidence.solid.arrows[0]==='none'&&evidence.dashed.arrows.length===1&&evidence.dashed.arrows[0]!=='none'&&!evidence.dashed.texts.includes('A-');
  result={status:pass?'pass':'fail',detail:JSON.stringify(evidence)};
} catch(error) {
  result={status:'infrastructure',detail:String(error)};
} finally {
  try {await browser?.close();} finally {server.closeAllConnections();server.close();clearTimeout(deadline);}
}
console.log(JSON.stringify(result));
