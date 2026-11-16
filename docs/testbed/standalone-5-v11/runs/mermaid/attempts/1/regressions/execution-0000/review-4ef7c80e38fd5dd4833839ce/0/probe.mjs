import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {once} from 'node:events';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const target=resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
  const path=resolve(target,'.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(target+sep)){res.writeHead(403).end();return;}
  try{
    const data=await readFile(path);
    res.setHeader('Content-Type',path.endsWith('.html')?'text/html':/\.m?js$/.test(path)?'text/javascript':'application/octet-stream');
    res.end(data);
  }catch{res.writeHead(404).end();}
});
let browser;
let result;
let timer;
try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page=await browser.newPage();
  const response=await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:8000});
  result=!response?.ok()?{status:'fail',detail:'Root index.html is unavailable'}:await Promise.race([page.evaluate(async()=>{
    if(typeof window.mermaid?.initialize!=='function'||typeof window.mermaid?.render!=='function')return {status:'fail',detail:'Missing Mermaid public API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    async function render(id,source){
      let svg;
      try{({svg}=await window.mermaid.render(id,source));}
      catch(e){return {error:String(e)};}
      const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
      if(doc.documentElement.localName!=='svg')return {error:'Invalid SVG'};
      return {labels:[...doc.querySelectorAll('text')].map(t=>t.textContent)};
    }
    const plain='Check draft --> final';
    const bracketed='Check [draft] --> final';
    const source=label=>'flowchart LR\nA["'+label+'"] --> B[Done]';
    const control=await render('quotedControl',source(plain));
    const diagram=await render('quotedBrackets',source(bracketed));
    const has=(output,label)=>output.labels?.includes('Done')&&output.labels
      .join(' ').replace(/\s+/g,' ').includes(label);
    const pass=has(control,plain)&&has(diagram,bracketed);
    return {status:pass?'pass':'fail',detail:JSON.stringify({control,diagram})};
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Browser evaluation exceeded 10 seconds')),10000);})]);
}catch(e){result={status:'infrastructure',detail:String(e)};}
finally{
  clearTimeout(timer);
  try { if(browser)await browser.close(); }
  catch(e){result={status:'infrastructure',detail:'Browser cleanup failed: '+e};}
  finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
console.log(JSON.stringify(result));
