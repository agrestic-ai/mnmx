/** Infrastructure-only capability check; never imports a reconstruction. */
import {createServer} from 'node:net';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'agrestic-preflight-'));
try{writeFileSync(join(dir,'probe'),'ok');if(readFileSync(join(dir,'probe'),'utf8')!=='ok')throw Error('Filesystem unavailable');}finally{rmSync(dir,{recursive:true,force:true});}
const server=createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});await new Promise(r=>server.close(r));
if(process.argv.includes('--redis')){execFileSync(process.env.REDIS_CLI||'/tmp/redis-7.2.6/src/redis-cli',['--version'],{timeout:5000});execFileSync('tclsh',[],{input:'puts [info patchlevel]\n',timeout:5000});execFileSync('tar',['--version'],{timeout:5000});}
if(process.argv.includes('--browser')){process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/agrestic-deep-browsers';const {chromium}=await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');const browser=await chromium.launch({headless:true});try{const page=await browser.newPage();await page.setContent('<button>ok</button>');if(await page.getByRole('button',{name:'ok'}).count()!==1)throw Error('Browser unavailable');}finally{await browser.close();}}
console.log(JSON.stringify({node:process.version,filesystem:true,loopback:true,browser:process.argv.includes('--browser')}));
