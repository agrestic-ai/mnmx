import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';

const root=resolve(process.argv[2]);
const server=createServer(async (req,res)=>{
  try {
    const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if (!path.startsWith(root+sep)) {res.writeHead(404).end();return;}
    const data=await readFile(path);
    res.setHeader('Content-Type',path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript');
    res.end(data);
  } catch {res.writeHead(404).end();}
});
let browser,result;
const timeout=setTimeout(()=>{
  console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 25 seconds'}));
  process.exit(1);
},25000);
try {
  process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  browser=await chromium.launch({timeout:8000,args:['--no-sandbox','--single-process','--no-zygote']});
  const page=await browser.newPage();
  const response=await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:8000});
  if (!response.ok()) result={status:'fail',detail:'index.html returned HTTP '+response.status()};
  else result=await page.evaluate(async ()=>{
    const fail=detail=>({status:'fail',detail});
    if (!window.mermaid?.initialize || !window.mermaid?.render) return fail('Missing Mermaid public API');
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    async function render(id,source){
      let value;
      try {value=await Promise.race([window.mermaid.render(id,source),new Promise((_,reject)=>setTimeout(()=>reject(Error('render timeout')),4000))]);}
      catch(error){return {error:String(error)};}
      const host=document.createElement('div');
      host.innerHTML=value?.svg??'';
      document.body.append(host);
      return {svg:host.querySelector('svg')};
    }
    const prefix='sequenceDiagram\nparticipant A as Sender\nNote right of A: ';
    const measure=async (id,label)=>{
      const {svg,error}=await render(id,prefix+label);
      if (!svg) return {error};
      const rows=[...svg.querySelectorAll('text, span, p')].filter(el=>el.textContent.trim() && label.includes(el.textContent.trim()) && !el.parentElement.closest('text, span, p'));
      const viewport=svg.getBoundingClientRect();
      const bounds=rows.map(el=>el.getBoundingClientRect());
      return {count:rows.length,length:rows.map(el=>el.textContent.replace(/\s/g,'')).join('').length,overflow:Math.max(0,...bounds.map(r=>Math.max(viewport.left-r.left,r.right-viewport.right,viewport.top-r.top,r.bottom-viewport.bottom)))};
    };
    const control=await measure('control','Preview');
    if (control.length!==7 || control.overflow>1) return fail('Short note control: '+JSON.stringify(control));
    const test=await measure('test','W'.repeat(80));
    const detail='80 W characters in a right-side note: '+JSON.stringify(test);
    return test.length===80 && test.overflow<=1 ? {status:'pass',detail} : fail(detail);
  });
} catch(error){result={status:'infrastructure',detail:String(error)};}
finally {
  try {await browser?.close();} finally {
    server.closeAllConnections();
    await new Promise(ok=>server.close(ok));
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(result));
