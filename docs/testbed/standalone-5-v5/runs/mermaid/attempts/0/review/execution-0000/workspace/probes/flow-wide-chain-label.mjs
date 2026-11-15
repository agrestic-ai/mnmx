import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, sep} from 'node:path';
const root=resolve(process.argv[2]);
let server,browser,result;
let timer;
try {
 process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
 const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
 server=createServer(async(req,res)=>{
   const pathname=new URL(req.url,'http://localhost').pathname;
   const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
   try{
     const data=await readFile(file);
     res.setHeader('Content-Type',file.endsWith('.html')?'text/html':/\.m?js$/.test(file)?'application/javascript':'application/octet-stream');
     res.end(data);
   }catch(error){res.writeHead(error.code==='ENOENT'?404:500).end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
 const page=await browser.newPage();
 const response=await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:10000});
 if(!response.ok()){
   result={status:response.status()===404?'fail':'infrastructure',detail:'Root page returned HTTP '+response.status()};
 }else{
   const evaluation=page.evaluate(async()=>{
     const label=Array(16).fill('WWWW').join(' ')+'W';
     if(typeof window.mermaid?.initialize!=='function'||typeof window.mermaid?.render!=='function')return {status:'fail',detail:'Public Mermaid API missing'};
     window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
     let svg;
     try{
       ({svg}=await window.mermaid.render('width-review','flowchart TB\n A["'+label+'"] --> B[Middle] --> C[Finish]'));
     }catch(error){return {status:'fail',detail:'Public render rejected chain: '+String(error)}}
     {
       const mount=document.createElement('div');
       mount.innerHTML=svg;
       document.body.append(mount);
       const diagram=mount.querySelector('svg');
       if(!diagram)return {status:'fail',detail:'Rendered output has no SVG'};
       const viewport=diagram.getBoundingClientRect();
       const parts=[...diagram.querySelectorAll('text')].filter(el=>el.textContent.includes('W'));
       const recovered=parts.map(el=>el.textContent).join('').match(/W/g)?.length??0;
       const bounds=parts.map(el=>el.getBoundingClientRect());
       const fits=bounds.every(b=>b.left>=viewport.left-1&&b.right<=viewport.right+1&&b.top>=viewport.top-1&&b.bottom<=viewport.bottom+1);
       return {status:fits&&recovered===label.match(/W/g).length?'pass':'fail',detail:JSON.stringify({label,characters:label.length,recovered,viewport:[viewport.left,viewport.right,viewport.top,viewport.bottom],bounds:bounds.map(b=>[b.left,b.right,b.top,b.bottom])})};
     }
   });
   result=await Promise.race([evaluation,new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(new Error('Browser evaluation exceeded 12 seconds')),12000);
   })]);
 }
}catch(error){result={status:'infrastructure',detail:String(error)}}
finally{
 try{await browser?.close()}finally{
   clearTimeout(timer);
   if(server?.listening){
     server.closeAllConnections();
     await new Promise(resolve=>server.close(resolve));
   }
 }
}
console.log(JSON.stringify(result));
