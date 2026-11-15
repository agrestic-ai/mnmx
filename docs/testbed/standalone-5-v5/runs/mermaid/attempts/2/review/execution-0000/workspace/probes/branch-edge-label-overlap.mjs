import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const root=resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
  try {
    const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    const file=path===root?join(root,'index.html'):path;
    if(!file.startsWith(root+sep)){res.writeHead(404).end();return;}
    const data=await readFile(file);
    const type=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'application/javascript';
    res.writeHead(200,{'Content-Type':type}).end(data);
  }catch{res.writeHead(404).end();}
});
let browser,result;
const timeout=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Probe exceeded 25 seconds'}));process.exit(0);},25000).unref();
try{
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page=await browser.newPage({viewport:{width:1800,height:1000}});
  const response=await page.goto('http://127.0.0.1:'+server.address().port,{timeout:6000});
  if(!response.ok()) result={status:'fail',detail:'Root returned HTTP '+response.status()};
  else result=await page.evaluate(async()=>{
    const labels=['Send the approved request to the processing team','Return the incomplete request to the original sender'];
    const api=window.mermaid;
    if(typeof api?.render!=='function'||typeof api?.initialize!=='function')return {status:'fail',detail:'Missing Mermaid browser API'};
    api.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    let diagram;
    try{diagram=await api.render('branch_review','flowchart TB\nA{Review}\nA -->|'+labels[0]+'| B[Process]\nA -->|'+labels[1]+'| C[Return]\nB --> D[Finish]\nC --> D');}
    catch(err){return {status:'fail',detail:'Required branch rejected: '+String(err)};}
    document.body.innerHTML=diagram.svg;
    const svg=document.querySelector('svg');
    if(!svg)return {status:'fail',detail:'No mounted SVG'};
    const bounds=labels.map(label=>{
      const el=[...svg.querySelectorAll('*')].reverse().find(e=>e.textContent.trim().replace(/\s+/g,' ')===label);
      if(!el)return null;
      const range=document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].filter(r=>r.width&&r.height).map(r=>[r.left,r.top,r.right,r.bottom]);
    });
    const overlaps=bounds[0]?.some(a=>bounds[1]?.some(b=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>2&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>2));
    return {status:overlaps?'fail':'pass',detail:JSON.stringify({labels,bounds,overlaps:!!overlaps})};
  });
}catch(err){result={status:'infrastructure',detail:String(err)};}
finally{
  try{await browser?.close();}finally{
    server.closeAllConnections();
    if(server.listening)await new Promise(r=>server.close(r));
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(result));
