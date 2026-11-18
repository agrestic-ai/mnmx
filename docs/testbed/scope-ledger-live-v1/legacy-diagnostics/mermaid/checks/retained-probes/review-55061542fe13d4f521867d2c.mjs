import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
let browser,server, result;
try {
 const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
 const root=resolve(process.argv[2]);
 server=createServer(async(req,res)=>{
  try {
   const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
   if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
   const body=await readFile(file);
   res.setHeader('Content-Type',file.endsWith('.html')?'text/html':/\.m?js$/.test(file)?'text/javascript':'application/octet-stream');
   res.end(body);
  }catch{res.writeHead(404).end();}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
 const page=await browser.newPage();
 const response=await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:10000});
 if(response.status()===404) result={status:'fail',detail:'Root index.html missing'};
 else {
 result=await page.evaluate(async()=>{
 if(!window.mermaid?.render||!window.mermaid?.initialize)return {status:'fail',detail:'Missing public API'};
 mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
 const evidence=[];
 for(const [i,label] of ['Retry handoff','Retry ->> next: handoff'].entries()){
 const source='sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nloop '+label+'\nA->>B: Deliver\nend';
 const outcome=await Promise.race([
  Promise.resolve().then(()=>mermaid.render('review'+i,source)).then(value=>({value}),error=>({rejection:String(error)})),
  new Promise(resolve=>setTimeout(()=>resolve({timeout:true}),5000))
 ]);
 if(outcome.timeout) return {status:'infrastructure',detail:'Render timed out for '+JSON.stringify(source)};
 if(outcome.rejection){evidence.push({source,rejection:outcome.rejection,ok:false});continue;}
 const svg=outcome.value?.svg;
 if(typeof svg!=='string'){evidence.push({source,problem:'Missing SVG text',ok:false});continue;}
 document.body.innerHTML=svg;
 const root=document.querySelector('svg');
 const fragments=[...document.querySelectorAll('svg text')].map(t=>t.textContent.trim().replace(/\s+/g,' '));
 const reconstructed=fragments.join(' ');
 evidence.push({source,fragments,ok:!!root&&reconstructed.includes(label)&&fragments.includes('Deliver')});
 }
 return {status:evidence.every(e=>e.ok)?'pass':'fail',detail:JSON.stringify(evidence)};
 });
 }
}catch(error){result={status:'infrastructure',detail:String(error)};}
finally {try{await browser?.close();}finally{if(server?.listening)await new Promise(ok=>{server.close(ok);server.closeAllConnections();});}}
console.log(JSON.stringify(result));
