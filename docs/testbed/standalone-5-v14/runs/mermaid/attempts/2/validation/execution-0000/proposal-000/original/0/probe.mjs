import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const target=resolve(process.argv[2]);
let browser,server,result;
const deadline=setTimeout(()=>{console.log(JSON.stringify({status:'infrastructure',detail:'Probe deadline exceeded'}));process.exit(1)},30000);
try {
  const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server=createServer(async(req,res)=>{
    try {
      const p=resolve(target,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname.replace(/^\/$/,'/index.html')));
      if(!p.startsWith(target+sep)){res.writeHead(403).end();return}
      const data=await readFile(p);
      res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2'})[extname(p)]||'application/octet-stream');
      res.end(data)
    }catch(e){res.writeHead(e.code==='ENOENT'?404:500).end()}
  });
  await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
  browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  page.setDefaultTimeout(5000);
  const response=await page.goto('http://127.0.0.1:'+server.address().port);
  if(response.status()===404 || !(await page.evaluate(()=>typeof window.mermaid?.render==='function' && typeof window.mermaid?.initialize==='function'))) {
    result={status:'fail',detail:'Missing root index.html or public Mermaid API'};
  } else {
    await page.evaluate(()=>mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false}));
    const measures=[];
    for(const label of ['Ready','WWWWWWWWWWWWWWWWWWWW']){
      const data=await page.evaluate(async(label)=>{
        const source='sequenceDiagram\nparticipant A as Sender\nparticipant B as Receiver\nA->>B: Deliver\nB->>B: '+label;
        let svg;
        try { ({svg}=await mermaid.render('reviewDiagram',source)) } catch(e){return {source,error:String(e)}}
        const host=document.createElement('div');host.style.margin='40px';
        document.body.replaceChildren(host);host.innerHTML=svg;
        await document.fonts.ready;
        const root=host.querySelector('svg');
        if(!root)return {source,missingSVG:true};
        const matching=[...root.querySelectorAll('text,foreignObject')].filter(x=>x.textContent.trim()===label);
        if(matching.length!==1)return {source,unmeasurable:true,contains:root.textContent.includes(label)};
        const node=matching[0];
        // Isolate the label's paint while preserving its layout and SVG ancestors.
        root.style.visibility='hidden';
        node.style.visibility='visible';
        node.setAttribute('data-review-label','');
        const b=root.getBoundingClientRect();
        const clip={x:Math.ceil(b.right)+1,y:Math.max(0,Math.floor(b.top)),width:70,height:Math.ceil(b.height)};
        root.style.overflow='hidden';
        return {source,clip,right:b.right};
      },label);
      if(data.clip){
        const clipped=await page.screenshot({clip:data.clip});
        await page.evaluate(()=>document.querySelector('body > div > svg').style.overflow='visible');
        const revealed=await page.screenshot({clip:data.clip});
        await page.evaluate(()=>document.querySelector('[data-review-label]').style.visibility='hidden');
        const withoutLabel=await page.screenshot({clip:data.clip});
        data.paintsOutside=clipped.equals(withoutLabel)&&!revealed.equals(withoutLabel);
        await page.evaluate(()=>document.querySelector('body > div > svg').style.visibility='visible');
      }
      measures.push(data)
    }
    const [control,test]=measures;
    const status=control.error||test.error||control.missingSVG||test.missingSVG?'fail':
      control.unmeasurable||test.unmeasurable||control.paintsOutside?'infrastructure':test.paintsOutside?'fail':'pass';
    result={status,detail:JSON.stringify(measures)};
  }
}catch(e){result={status:'infrastructure',detail:String(e)}}finally{
  try{await browser?.close()}finally{
    if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r))}
    clearTimeout(deadline)
  }
}
console.log(JSON.stringify(result));
