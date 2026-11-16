import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';
let browser,server,status='infrastructure',detail;
try {
  const root=resolve(process.argv[2]);
  const exists=await stat(resolve(root,'index.html')).then(s=>s.isFile(),e=>{if(e.code==='ENOENT')return false;throw e;});
  if(!exists){status='fail';detail='Missing root index.html';}
  else {
    const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
    server=createServer(async(req,res)=>{
      try{
        const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/^\/$/,'/index.html'));
        if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
        const bytes=await readFile(file);
        res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');
        res.end(bytes);
      }catch{res.writeHead(404).end();}
    });
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    browser=await chromium.launch({timeout:8000,args:['--no-sandbox','--single-process','--no-zygote']});
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port,{timeout:8000});
    const result=await page.evaluate(async()=>{
      if(typeof window.mermaid?.render!=='function'||typeof window.mermaid?.initialize!=='function')return {missing:true};
      window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      const render=async(label,id)=>{
        const source='flowchart LR\nA['+label+'] --> B[Done]';
        try{
          const {svg}=await Promise.race([window.mermaid.render(id,source),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Render timeout')),4000))]);
          const parsed=new DOMParser().parseFromString(svg,'image/svg+xml');
          const mounted=document.body.appendChild(document.importNode(parsed.documentElement,true));
          const fragments=[...mounted.querySelectorAll('text,foreignObject')].map(e=>e.textContent);
          mounted.remove();
          const visibleText=fragments.map(fragment=>fragment.toWellFormed()).join('');
          return {source,parseError:parsed.querySelector('parsererror')?.textContent,fragments,visibleText,ok:visibleText.includes(label)&&visibleText.includes('Done')};
        }catch(e){return {source,error:String(e)};}
      };
      return {control:await render('Short😀End','checkControl'),test:await render('abcdefghijklmnopqrstuvw😀End','checkUnicode')};
    });
    status=result.missing||!result.control?.ok||!result.test?.ok?'fail':'pass';
    detail=JSON.stringify(result);
  }
}catch(e){detail=String(e);}
finally{
  try{await browser?.close();}catch(e){console.error(e);}
  if(server?.listening){server.closeAllConnections();await new Promise(ok=>server.close(ok));}
}
console.log(JSON.stringify({status,detail}));
