import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const root=resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  try {
    const data=await readFile(path);
    res.setHeader('Content-Type',path.endsWith('.html')?'text/html':'text/javascript');
    res.end(data);
  } catch(error){res.writeHead(error.code==='ENOENT'?404:500).end();}
});
let browser, result;
const timeout=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Probe deadline expired'}));process.exit(1);},25000);
try{
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:10000});
  const page=await browser.newPage();
  page.setDefaultTimeout(8000);
  const response=await page.goto('http://127.0.0.1:'+server.address().port+'/');
  if(response.status()===404) result={status:'fail',detail:'Root index.html is missing'};
  else if(!response.ok()) throw Error('HTTP '+response.status());
  else result=await page.evaluate(async()=>{
    if(typeof window.mermaid?.render!=='function'||typeof window.mermaid?.initialize!=='function')return {status:'fail',detail:'Missing public Mermaid API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const cases=[
      'flowchart LR\nStage[Start]\nNext[Finish]\nStage --> Next',
      'flowchart LR\nStage[Start]\nNext[Finish]\nStage-->Next',
    ];
    const details=[];
    for(const [i,source] of cases.entries()){
      let output;
      try {output=await window.mermaid.render('audit'+i,source);}
      catch(error){details.push({source,error:String(error)});continue;}
      const mount=document.createElement('div');
      document.body.append(mount);
      mount.innerHTML=output.svg;
      const svg=mount.querySelector('svg');
      const labels=Array.from(svg?.querySelectorAll('text, foreignObject')||[])
        .filter(node=>{const bounds=node.getBoundingClientRect();return bounds.width>0&&bounds.height>0;})
        .map(node=>node.textContent.trim());
      details.push({source,labels,ok:labels.includes('Start')&&labels.includes('Finish')});
      mount.remove();
    }
    return {status:details.every(detail=>detail.ok)?'pass':'fail',detail:JSON.stringify(details)};
  });
}catch(error){result={status:'infrastructure',detail:String(error)};}
finally{
  try{await browser?.close();}finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));clearTimeout(timeout);}
}
console.log(JSON.stringify(result));
