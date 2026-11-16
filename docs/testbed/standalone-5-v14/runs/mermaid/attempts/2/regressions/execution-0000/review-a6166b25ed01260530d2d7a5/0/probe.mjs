import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {existsSync} from 'node:fs';
const mode = 'unicode';
const root=resolve(process.argv[2]);
const watchdog=setTimeout(()=>{
 console.log(JSON.stringify({status:'infrastructure',detail:'Browser probe exceeded 25 seconds'}));
 process.exit(1);
},25000);
let browser,server,result;
try{
 if(!existsSync(resolve(root,'index.html'))){
  result={status:'fail',detail:'Missing root index.html'};
 }else{
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
server=createServer(async(req,res)=>{
 const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 try{
 const file=(await stat(p)).isDirectory()?resolve(p,'index.html'):p;
 const asset=await readFile(file);
 res.setHeader('Content-Type',extname(file)==='.html'?'text/html':'text/javascript');res.end(asset);
 }catch{res.writeHead(404).end();}
});
await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});
browser=await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'],timeout:8000});
const page=await browser.newPage({viewport:{width:1600,height:1200}});
await page.goto('http://127.0.0.1:'+server.address().port,{timeout:8000});

 const measured=await page.evaluate(async mode=>{
  if(typeof window.mermaid?.initialize!=='function'||typeof window.mermaid?.render!=='function')
   return {apiMissing:true};
  window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
  function branch(a,b,edge){
   const pair=edge?['|'+a+'| B[Approve]','|'+b+'| C[Decline]']:[' B['+a+']',' C['+b+']'];
   return 'flowchart TB\nA[Start] -->'+pair[0]+'\nA -->'+pair[1]+'\nB --> D[Done]\nC --> D';
  }
  const sequence=a=>'sequenceDiagram\nparticipant A as '+a+'\nparticipant B as Receiver\nA->>B: Deliver';
  let cases;
  if(mode==='heading'){
   const short='First customer', long=Array(5).fill('Customer support').join(' ');
   cases=[[sequence(short),[short,'Deliver']],[sequence(long),[long,'Deliver']]];
  }else if(mode==='edges'){
   const input=['Accept this request','Reject this request'];
   cases=[[branch('Yes','No',true),['Yes','No']],[branch(...input,true),input]];
  }else{
   const input=['漢'.repeat(24),'字'.repeat(24)];
   cases=[[branch('Draft','Review',false),['Draft','Review']],[branch(...input,false),input]];
  }
  const box=r=>[r.left,r.top,r.right,r.bottom];
  const cross=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>1&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>1;
  const compact=s=>s.replace(/\s/g,'');
  const measurements=[];
  for(const [i,[source,labels]] of cases.entries()){
   let svg;
   try{({svg}=await window.mermaid.render('measurement'+i,source));}
   catch(e){measurements.push({source,rejected:String(e)});continue;}
   document.body.innerHTML=svg;
   await document.fonts.ready;
   const diagram=document.querySelector('svg');
   if(!diagram){measurements.push({source,missingSVG:true});continue;}
   const viewport=box(diagram.getBoundingClientRect());
   // Measure individual characters. Both native SVG text and HTML inside SVG
   // are supported, including wrapped text split across elements.
   const walker=document.createTreeWalker(diagram,NodeFilter.SHOW_TEXT);
   const glyphs=[];
   for(let n=walker.nextNode();n;n=walker.nextNode()){
    if(!n.parentElement.closest('text, foreignObject')||n.parentElement.closest('defs'))continue;
    let offset=0;
    for(const ch of n.data){
     const start=offset;offset+=ch.length;
     if(!compact(ch))continue;
     const range=document.createRange();range.setStart(n,start);range.setEnd(n,offset);
     const r=range.getBoundingClientRect();
     if(r.width&&r.height)glyphs.push({ch,b:box(r)});
    }
   }
   const all=glyphs.map(g=>g.ch).join('');
   const runs=labels.map(label=>{
    const token=compact(label);
    const occurrences=[];
    for(let p=all.indexOf(token);p>=0;p=all.indexOf(token,p+token.length))
     occurrences.push(glyphs.slice(Array.from(all.slice(0,p)).length,Array.from(all.slice(0,p+token.length)).length));
    return occurrences;
   });
   if(runs.some(list=>!list.length)){measurements.push({source,lookupUnavailable:true,text:all});continue;}
   const clipped=runs.map(list=>list.every(run=>run.some(({b})=>b[0]<viewport[0]-1||b[1]<viewport[1]-1||b[2]>viewport[2]+1||b[3]>viewport[3]+1)));
   const overlaps=runs[0].every(a=>runs[1].every(b=>a.some(g=>b.some(h=>cross(g.b,h.b)))));
   const bounds=runs.map(list=>list.map(run=>run.reduce((a,{b})=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[Infinity,Infinity,-Infinity,-Infinity])));
   measurements.push({source,viewport,bounds,clipped,overlaps});
  }
  return {measurements};
 },mode);
 const [control,test]=measured.measurements??[];
 const status=measured.apiMissing?'fail':
  !control?.clipped||control.clipped.some(Boolean)||control.overlaps?'infrastructure':
  test.rejected||test.missingSVG?'fail':
  test.lookupUnavailable?'infrastructure':
  test.clipped.some(Boolean)||test.overlaps?'fail':'pass';
 result={status,detail:JSON.stringify(measured)};
 }
}catch(e){result={status:'infrastructure',detail:String(e)};}
finally{
 try{await browser?.close();}
 finally{if(server?.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}}
 clearTimeout(watchdog);
}
console.log(JSON.stringify(result));
