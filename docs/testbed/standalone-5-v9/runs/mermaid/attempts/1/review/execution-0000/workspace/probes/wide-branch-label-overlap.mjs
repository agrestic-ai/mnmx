import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
let server,browser;
const timeout=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Timed out'}));process.exit(1)},25000);
let result;
try {
const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
server=createServer(async(req,res)=>{
const path=new URL(req.url,'http://localhost').pathname;
try {
const data=await readFile(join(process.argv[2],path==='/'?'index.html':path));
res.setHeader('Content-Type',path.endsWith('.js')||path.endsWith('.mjs')?'application/javascript':path.endsWith('.css')?'text/css':'text/html');
res.end(data);
} catch {res.writeHead(404).end()}
});
await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
const page=await browser.newPage({viewport:{width:1600,height:1200}});
const response=await page.goto('http://127.0.0.1:'+server.address().port,{timeout:8000});
result=response.status()===404?{status:'fail',detail:'Root index.html missing'}:await page.evaluate(async()=>{
if(!window.mermaid?.render)return {status:'fail',detail:'Public render API missing'};
window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
const labels=['W'.repeat(23)+'A','W'.repeat(23)+'B'];
const source=`flowchart TB
S[Origin] --> A[${labels[0]}]
S --> B[${labels[1]}]
A --> J[Join]
B --> J`;
let svg;
try { ({svg}=await window.mermaid.render('wideBranch',source)); }
catch(error) {return {status:'fail',detail:'Branch render rejected: '+error.message};}
document.body.innerHTML=svg;
const texts=[...document.querySelectorAll('svg text')];
const bounds=labels.map(label=>{
  const element=texts.find(text=>text.textContent.replace(/\s/g,'')===label);
  if(!element)return null;
  const {left,right,top,bottom}=element.getBoundingClientRect();
  return {left,right,top,bottom};
});
const [a,b]=bounds;
const overlap=a&&b&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1
  && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
return {status:!a||!b||overlap?'fail':'pass',detail:JSON.stringify({labels,bounds,overlap})};
});
} catch(e){result={status:'infrastructure',detail:String(e)}}
finally{try{await browser?.close()}finally{server?.closeAllConnections();if(server?.listening)await new Promise(r=>server.close(r));clearTimeout(timeout)}}
console.log(JSON.stringify(result));
