import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const target=resolve(process.argv[2]);
let server,browser,result;
const timer=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 25 seconds'}));process.exit(1)},25000);
try {
 const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
 server=createServer(async(req,res)=>{
  try{
   const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const data=await readFile(join(target,path==='/'?'index.html':path));
   res.setHeader('Content-Type',path==='/'?'text/html':path.endsWith('.js')||path.endsWith('.mjs')?'text/javascript':'application/octet-stream');
   res.end(data);
  } catch {res.writeHead(404).end();}
 });
 await new Promise((ok,bad)=>server.once('error',bad).listen(0,'127.0.0.1',ok));
 browser=await chromium.launch({timeout:8000,args:['--no-sandbox','--single-process','--no-zygote']});
 const page=await browser.newPage();
 const response=await page.goto('http://127.0.0.1:'+server.address().port,{timeout:5000});
 if(!response.ok()) result={status:'fail',detail:'Root HTTP '+response.status()};
 else result=await page.evaluate(async()=>{
  if(!window.mermaid?.render||!window.mermaid?.initialize)return {status:'fail',detail:'Missing Mermaid API'};
  window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
  const label='abcdefghijklmnopqrstu😀End';
  const source='flowchart LR\nA['+label+'] --> B[Done]';
  let svg;
  try {({svg}=await window.mermaid.render('unicode_case',source));}
  catch(e){return {status:'fail',detail:String(e)};}
  // Decode a standalone SVG as UTF-8, as when saving or serving the returned text.
  document.body.innerHTML=new TextDecoder().decode(new TextEncoder().encode(svg));
  const labels=[...document.querySelectorAll('svg text, svg foreignObject')].map(e=>e.textContent);
  const ok=labels.includes(label)&&labels.includes('Done');
  return {status:ok?'pass':'fail',detail:JSON.stringify({expected:label,labels})};
 });
} catch(e){result={status:'infrastructure',detail:String(e)}}
finally {
 try {await browser?.close()} finally {
  if(server?.listening)await new Promise(ok=>server.close(ok));
  clearTimeout(timer);
 }
}
console.log(JSON.stringify(result));
