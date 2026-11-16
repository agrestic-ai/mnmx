import http from 'node:http';
import {resolve, extname, sep} from 'node:path';
import {readFile, access} from 'node:fs/promises';

const target = resolve(process.argv[2]);
const watchdog = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure',detail:'Browser probe exceeded 25 seconds'}));
  process.exit(1);
}, 25000);
let server, browser;
let result;
try {
  await access(resolve(target,'index.html')).catch(error => {
    if(error.code === 'ENOENT') result = {status:'fail',detail:'Missing root index.html'};
    throw error;
  });
  process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server=http.createServer(async (req,res)=>{
    try {
      const path=resolve(target,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
      if(!path.startsWith(target+sep)) { res.writeHead(404).end(); return; }
      const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
      res.writeHead(200,{'Content-Type':types[extname(path)] || 'application/octet-stream'}).end(await readFile(path));
    } catch { res.destroy(); }
  });
  await new Promise((ok,bad)=>server.once('error',bad).listen(0,'127.0.0.1',ok));
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{timeout:5000});
  const observations=await page.evaluate(async ()=>{
    if(typeof window.mermaid?.render!=='function' || typeof window.mermaid?.initialize!=='function')
      return {error:'Missing public Mermaid API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const labels=['Retry','When WWWWW WWWWW WWWWW WWWWW WWWWW WWWWW WWWWW WWWWW WWWWW WWWWW requests arrive'];
    const holder=document.body.appendChild(document.createElement('div'));
    const checks=[];
    for(const [i,label] of labels.entries()){
      const source='sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nloop '+label+'\nA->>B: Ping\nend';
      let rendered;
      try { rendered=await window.mermaid.render('reviewLoop'+i,source); }
      catch(error){checks.push({error:String(error)});continue;}
      holder.innerHTML=rendered.svg;
      const svg=holder.querySelector('svg');
      if(!svg){checks.push({error:'Missing SVG'});continue;}
      const vp=svg.getBoundingClientRect();
      const elements=[...svg.querySelectorAll('text')];
      const normalize=s=>s.replace(/\s+/g,' ').trim();
      const compact=s=>s.replace(/\s+/g,'');
      let matches=[];
      for(let start=0;start<elements.length;start++){
        let joined='';
        for(let end=start;end<elements.length;end++){
          joined+=compact(elements[end].textContent);
          if(joined.includes(compact(label))){
            const range=elements.slice(start,end+1);
            if(!matches.length || range.length<matches.length) matches=range;
            break;
          }
        }
      }
      const visible=matches.length>0 && matches.every(el=>{
        const rect=el.getBoundingClientRect();
        return rect.width>0 && rect.height>0 && rect.left>=vp.left-1 && rect.right<=vp.right+1 &&
          rect.top>=vp.top-1 && rect.bottom<=vp.bottom+1 && getComputedStyle(el).visibility==='visible';
      });
      checks.push({label,length:label.length,visible,message:elements.some(el=>normalize(el.textContent)==='Ping'),
        viewport:[vp.left,vp.right],bounds:matches.map(el=>{const r=el.getBoundingClientRect();return [r.left,r.right];})});
    }
    return checks;
  });
  result={status:Array.isArray(observations)&&observations.every(x=>x.visible&&x.message)?'pass':'fail',
    detail:JSON.stringify(observations)};
} catch(error){
  result??={status:'infrastructure',detail:String(error)};
} finally {
  try {await browser?.close();}
  finally {
    if(server?.listening){server.closeAllConnections();await new Promise(done=>server.close(done));}
    clearTimeout(watchdog);
  }
}
console.log(JSON.stringify(result));
