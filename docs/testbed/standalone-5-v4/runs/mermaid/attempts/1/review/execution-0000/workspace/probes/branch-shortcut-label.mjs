import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
let server,browser,result;
const watchdog=setTimeout(()=>{ console.log(JSON.stringify({status:'infrastructure',detail:'Browser probe timed out'})); process.exit(1);},25000);
try {
 const root=resolve(process.argv[2]);
 const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
 server=createServer(async(req,res)=>{
   const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
   if(!path.startsWith(root+sep)){res.writeHead(404).end();return;}
   try {const data=await readFile(path);const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};res.setHeader('content-type',types[extname(path)]||'application/octet-stream');res.end(data);}
   catch(error){res.writeHead(error.code==='ENOENT'?404:500).end();}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});
 browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const response=await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:8000});
 if(response.status()===404) result={status:'fail',detail:'Missing root index.html'};
 else if(!response.ok()) throw Error('HTTP '+response.status());
 else result=await page.evaluate(async()=>{
   if(typeof window.mermaid?.render!=='function'||typeof window.mermaid.initialize!=='function')return {status:'fail',detail:'Missing window.mermaid API'};
   window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
   const source='flowchart LR\nA[Start] -->|Via review| B[Review]\nB -->|Approved| C[Merge]\nA -->|Direct| C\nC -->|Finish| D[Done]';
   let rendered;
   try{rendered=await window.mermaid.render('reviewBranch',source);}catch(error){return {status:'fail',detail:'Render rejected '+JSON.stringify(source)+' with '+String(error)};}
   const mount=document.createElement('div');
   document.body.append(mount);
   mount.innerHTML=rendered.svg;
   const svg=mount.querySelector('svg');
   if(!svg)return {status:'fail',detail:'No returned SVG'};
   const observations=['Start','Review','Merge','Done','Via review','Approved','Direct','Finish'].map(label=>{
     const node=[...svg.querySelectorAll('text, foreignObject *')].find(el=>el.textContent.trim()===label);
     if(!node)return {label,visible:false,reason:'missing text'};
     const r=node.getBoundingClientRect();
     const hits=[0.15,0.35,0.5,0.65,0.85].map(f=>document.elementFromPoint(r.x+r.width*f,r.y+r.height/2));
     return {label,visible:hits.some(at=>at&&(node===at||node.contains(at))),hitText:hits.map(at=>at?.textContent?.slice(0,60))};
   });
   return {status:observations.every(o=>o.visible)?'pass':'fail',detail:JSON.stringify(observations)};
 });
} catch(error){result={status:'infrastructure',detail:String(error)};}
finally {
 try {await browser?.close();} finally {if(server?.listening){server.closeAllConnections();await new Promise(ok=>server.close(ok));}}
 clearTimeout(watchdog);
}
console.log(JSON.stringify(result));
