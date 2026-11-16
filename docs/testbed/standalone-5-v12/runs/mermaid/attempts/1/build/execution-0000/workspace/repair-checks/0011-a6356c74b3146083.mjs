import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const target=resolve(process.argv[2]);
let server,browser;
let result={status:'infrastructure',detail:'Probe did not complete'};
const finish=(status,detail)=>({status,detail});
const timer=setTimeout(()=>{console.log(JSON.stringify(finish('infrastructure','Probe exceeded 25 seconds')));process.exit(1)},25000).unref();
try {
 if (!(await stat(resolve(target,'index.html')).catch(e=>{if(e.code==='ENOENT')return null;throw e}))?.isFile()) {
  result=finish('fail','Target index.html missing');
 } else {
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server=http.createServer((req,res)=>{
   const pathname=new URL(req.url,'http://localhost').pathname;
   const file=resolve(target,'.'+(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(target+sep)){res.writeHead(403).end();return;}
   const stream=createReadStream(file);
   stream.on('error',()=>res.writeHead(404).end());
   stream.on('open',()=>{res.setHeader('Content-Type',file.endsWith('.html')?'text/html':/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');stream.pipe(res)});
  });
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page=await browser.newPage({viewport:{width:1700,height:900}});
  page.setDefaultTimeout(3500);
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:5000});
  const measure=async(shortcut)=>{
   const info=await page.evaluate(async shortcut=>{
    if(typeof window.mermaid?.render!=='function'||typeof window.mermaid.initialize!=='function')return {failure:'Public Mermaid API missing'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const src='flowchart LR\nA[Start] --> B[Checkpoint]\nB -->'+(shortcut?'':'|Bypass|')+' C[Decide]\n'+(shortcut?'A -->|Bypass| C\n':'')+'C -->|Left| D[Alpha]\nC -->|Right| E[Beta]\nD --> F[Finish]\nE --> F';
    let svg;
    try {({svg}=await window.mermaid.render(shortcut?'shortcut':'control',src));}
    catch(e){return {failure:'Supported chart rejected: '+String(e)}}
    const parsed=new DOMParser().parseFromString(svg,'image/svg+xml');
    if(parsed.documentElement.localName!=='svg')return {failure:'Returned SVG cannot be parsed'};
    document.body.replaceChildren(document.importNode(parsed.documentElement,true));
    const labels=[...document.querySelectorAll('svg text, svg foreignObject')];
    if(!['Start','Checkpoint','Decide','Alpha','Beta','Finish','Left','Right'].every(s=>labels.some(el=>el.textContent.trim()===s)))return {failure:'Missing chart labels'};
    const label=labels.find(el=>el.textContent.trim()==='Bypass');
    if(!label)return {failure:'Missing Bypass label'};
    label.setAttribute('data-probe-bypass','');
    const b=label.getBoundingClientRect();
    const x=Math.max(0,Math.floor(b.left)-2),y=Math.max(0,Math.floor(b.top)-2);
    const width=Math.min(innerWidth,Math.ceil(b.right)+2)-x,height=Math.min(innerHeight,Math.ceil(b.bottom)+2)-y;
    return {x,y,width,height};
   },shortcut);
   if(info.failure)return info;
   if(info.width<=0||info.height<=0)return {failure:'Bypass has no on-screen text bounds'};
   await page.evaluate(()=>document.fonts.ready.then(()=>true));
   const before=await page.screenshot({clip:info});
   await page.locator('[data-probe-bypass]').evaluate(el=>el.style.setProperty('opacity','0','important'));
   const after=await page.screenshot({clip:info});
   return {changed:!before.equals(after),region:info};
  };
  const control=await measure(false);
  const shortcut=await measure(true);
  const detail=JSON.stringify({control,shortcut});
  result=finish(control.failure||shortcut.failure?'fail':!control.changed?'infrastructure':shortcut.changed?'pass':'fail',detail);
 }
} catch(e){result=finish('infrastructure',String(e))}
finally{
 try {await browser?.close()} finally {if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok));}}
 clearTimeout(timer);
 console.log(JSON.stringify(result));
}
