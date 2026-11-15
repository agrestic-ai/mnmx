import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= '/tmp/agrestic-deep-browsers';
export async function run(split,candidate){
 const cases=JSON.parse(await readFile(new URL(split+'-data.json',import.meta.url),'utf8'));
 let browser,server;
 try {
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || '/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser=await chromium.launch({headless:true});
  const root=resolve(candidate);server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(path!==root&&!path.startsWith(root+sep))throw Error('path');const target=path===root?resolve(root,'index.html'):path;res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(target)]||'application/octet-stream');res.end(await readFile(target));}catch{res.writeHead(404);res.end('Not found');}});
  await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
  const results=[];
  for(const c of cases){const page=await browser.newPage();let status='pass',detail='Browser SVG semantics passed';try{
   await page.goto('http://127.0.0.1:'+server.address().port,{timeout:10000});
   await page.waitForFunction(()=>typeof window.mermaid?.render==='function',{},{timeout:5000});
   const out=await page.evaluate(async c=>{
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    if(c.repeat)await mermaid.render('prior',c.priorSource||'flowchart LR\n P[PreviousOnly] --> Q[ObsoleteOnly]');
    let result;try{result=await mermaid.render('diagram',c.source);}catch(e){return {rejected:true,error:String(e)}}
    if(typeof result?.svg!=='string')throw Error('render must return svg text');
    const mount=document.createElement('div');mount.innerHTML=result.svg;document.body.replaceChildren(mount);const svg=mount.querySelector('svg');if(!svg)throw Error('No SVG');
    const bounds=svg.getBoundingClientRect();
    // Match complete text containers as well as leaves: Mermaid splits words into nested tspans.
    const textNodes=[...svg.querySelectorAll('text,tspan,p,span')];
    const labelBox=label=>{const found=textNodes.filter(e=>{const t=e.textContent.trim();return [label,...(c.labelVariants?.[label]||[])].some(v=>v.replace(/\s+/g,'')===t.replace(/\s+/g,''))||(c.loopLabels?.includes(label)&&[label,'['+label+']'].includes(t.replace(/^loop\s*/i,'')));}).map(e=>{const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}}).filter(b=>b.w>0&&b.h>0).sort((a,b)=>a.y-b.y);return found[0]||null;};
    return {rejected:false,width:bounds.width,height:bounds.height,left:bounds.left,top:bounds.top,labels:Object.fromEntries(c.labels.map(l=>[l,labelBox(l)])),text:svg.textContent,edges:[...svg.querySelectorAll('path,line,polyline')].filter(e=>{
      // SVG presentation attributes and CSS both contribute to the computed marker.
      if(e.closest('defs'))return false;
      const style=getComputedStyle(e),marker=style.markerEnd;
      if(!marker||marker==='none'||!marker.startsWith('url('))return false;
      for(let node=e;node&&node!==svg.parentElement;node=node.parentElement){const s=getComputedStyle(node);if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||Number(s.opacity)===0)return false;}
      try{if(!(e.getTotalLength()>0))return false;}catch{return false;}
      const b=e.getBoundingClientRect();return Number.isFinite(b.width)&&Number.isFinite(b.height)&&(b.width>0||b.height>0);
    }).length,diamond:[...svg.querySelectorAll('polygon')].some(e=>!e.closest('defs')),dashed:[...svg.querySelectorAll('path,line')].some(e=>!e.closest('defs')&&getComputedStyle(e).strokeDasharray!=='none'),scripts:svg.querySelectorAll('script').length};
   },c);
   const assert=(ok,msg)=>{if(!ok)throw Error(msg+' '+JSON.stringify(out));};
   if(c.invalid)assert(out.rejected,'Malformed input unexpectedly accepted');else{
    assert(!out.rejected,'Valid diagram rejected');assert(out.width>0&&out.height>0,'SVG has no dimensions');
    for(const l of c.labels)assert(out.labels[l],`Missing or invisible label ${l}`);
    if(c.edges)assert(out.edges>=c.edges,'Missing directed arrowheads');if(c.diamond)assert(out.diamond,'No diamond shape');if(c.dashed)assert(out.dashed,'No dashed message');
    if(c.direction){const axis=['LR','RL'].includes(c.direction)?'x':'y',sign=['LR','TB'].includes(c.direction)?1:-1;for(let i=1;i<c.labels.length;i++){const a=out.labels[c.labels[i-1]],b=out.labels[c.labels[i]];assert(sign*(b[axis]-a[axis])>(axis==='x'?(a.w+b.w)/2:(a.h+b.h)/2),'Direction or label separation incorrect');}}
    if(c.inside)for(const l of c.inside){const b=out.labels[l];assert(b.x-b.w/2>=out.left-1&&b.x+b.w/2<=out.left+out.width+1&&b.y-b.h/2>=out.top-1&&b.y+b.h/2<=out.top+out.height+1,'Label outside SVG viewport: '+l);}
    if(c.order)for(let i=1;i<c.order.length;i++)assert(out.labels[c.order[i]].y>out.labels[c.order[i-1]].y,'Message order incorrect');
    if(c.actors)assert(Math.abs(out.labels[c.actors[0]].x-out.labels[c.actors[1]].x)>20,'Participant columns overlap');
    assert(!out.scripts,'Executable script in SVG');if(c.repeat)assert(!out.text.includes('PreviousOnly')&&!out.text.includes('ObsoleteOnly'),'Previous diagram leaked');
   }
  }catch(e){status='fail';detail=String(e.message).slice(0,2400);}finally{await page.close();}results.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status,detail});}
  console.log(JSON.stringify(results));
 }catch(e){console.log(JSON.stringify(cases.map(c=>({id:c.id,goalId:c.goalId,entryId:c.entryId,status:'infrastructure',detail:String(e)}))));}
 finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}
}
