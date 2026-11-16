import {createServer} from 'node:http';
import {readFile,access} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const target=resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
 try{
 const path=resolve(target,'.'+new URL(req.url,'http://localhost').pathname);
 if(!path.startsWith(target+sep)){res.writeHead(403).end();return;}
 const body=await readFile(path);
 res.setHeader('Content-Type',extname(path)==='.html'?'text/html':'application/javascript');
 res.end(body);
 }catch{res.writeHead(404).end();}
});
let browser,result;
const timeout=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Probe deadline exceeded'}));process.exit(0)},30000);
try{
 try{await access(resolve(target,'index.html'));}catch(e){if(e.code!=='ENOENT')throw e;result={status:'fail',detail:'Missing root index.html'};}
 if(!result){
 process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
 const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
 await new Promise((ok,bad)=>server.once('error',bad).listen(0,'127.0.0.1',ok));
 browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:8000});
 result=await page.evaluate(async()=>{
 if(typeof window.mermaid?.render!=='function'||typeof window.mermaid?.initialize!=='function')return {status:'fail',detail:'Missing Mermaid API'};
 window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
 async function sample(arrow,id){
 try{
 const {svg}=await window.mermaid.render(id,'flowchart LR\nA[Start]\nB[Finish]\n'+arrow);
 const host=document.createElement('div');
 document.body.append(host);
 host.innerHTML=svg;
 const root=host.querySelector('svg');
 const labels=[...root?.querySelectorAll('text')??[]].map(e=>e.textContent).join(' | ');
 const markers=[...root?.querySelectorAll('[marker-end]')??[]].map(e=>e.getAttribute('marker-end')).filter(value=>value&&value!=='none').length;
 host.remove();
 return {labels,markers,ok:labels.includes('Start')&&labels.includes('Finish')&&markers===1};
 }catch(e){return {error:String(e),ok:false};}
 }
 const control=await sample('A --> B','spaced');
 const compact=await sample('A-->B','compact');
 return {status:control.ok&&compact.ok?'pass':'fail',detail:JSON.stringify({control,compact})};
 });
 }
}catch(e){result={status:'infrastructure',detail:String(e)};}
finally{
 try{await browser?.close();}catch(e){console.error(String(e));}
 server.closeAllConnections();
 if(server.listening)await new Promise(ok=>server.close(ok));
 clearTimeout(timeout);
}
console.log(JSON.stringify(result));
