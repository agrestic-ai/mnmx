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
   const observations=[];
   for(const [i,label] of ['Ready',Array(9).fill('WWWWWWWW').join(' ')].entries()){
     const source='sequenceDiagram\nparticipant A\nparticipant B\nA->>B: Ping\nNote right of B: '+label;
     let rendered;
     try{rendered=await window.mermaid.render('review'+i,source);}catch(error){return {status:'fail',detail:'Render rejected '+JSON.stringify(source)+' with '+String(error)};}
     const mount=document.createElement('div');
     document.body.append(mount);
     mount.innerHTML=rendered.svg;
     const svg=mount.querySelector('svg');
     if(!svg)return {status:'fail',detail:'No returned SVG'};
     const viewport=svg.getBoundingClientRect();
     const matches=[...svg.querySelectorAll('text,tspan')].filter(el=>!el.querySelector('tspan')&&(/^[W\s]+$/.test(el.textContent)||el.textContent.trim()===label));
     const bounds=matches.map(el=>{const r=el.getBoundingClientRect();return [r.left,r.right,r.top,r.bottom];});
     const full=matches.map(el=>el.textContent).join('').replace(/\s/g,'')===label.replace(/\s/g,'');
     const visible=full&&bounds.every(([l,r,t,b])=>r>l&&b>t&&l>=viewport.left-1&&r<=viewport.right+1&&t>=viewport.top-1&&b<=viewport.bottom+1);
     observations.push({label,full,visible,bounds,viewport:[viewport.left,viewport.right,viewport.top,viewport.bottom],ping:[...svg.querySelectorAll('text')].some(el=>el.textContent.trim()==='Ping')});
     mount.remove();
   }
   return {status:observations.every(o=>o.visible&&o.ping)?'pass':'fail',detail:JSON.stringify(observations)};
 });
} catch(error){result={status:'infrastructure',detail:String(error)};}
finally {
 try {await browser?.close();} finally {if(server?.listening){server.closeAllConnections();await new Promise(ok=>server.close(ok));}}
 clearTimeout(watchdog);
}
console.log(JSON.stringify(result));
