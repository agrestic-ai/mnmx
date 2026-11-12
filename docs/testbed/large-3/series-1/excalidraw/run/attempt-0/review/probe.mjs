import {chromium} from '/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
const out='/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/excalidraw/run/attempt-0/review';
const browser=await chromium.launch({headless:true});
const log=[];
for(const [label,url] of [['candidate','http://127.0.0.1:4329'],['original','http://127.0.0.1:4318']]){
const context=await browser.newContext({viewport:{width:1280,height:800},acceptDownloads:true});const p=await context.newPage();try { await p.goto(url); } catch(e) { log.push({label,error:e.message}); await context.close(); continue; }await p.waitForTimeout(1200);
await p.getByRole('radio',{name:'Text',exact:true}).check({force:true});await p.mouse.click(450,350);await p.keyboard.insertText('Hello canvas\nCafé');await p.keyboard.press('Escape');await p.screenshot({path:`${out}/${label}-text.png`});
log.push({label,phase:'text',textareas:await p.locator('textarea').evaluateAll(es=>es.map(e=>({value:e.value,display:getComputedStyle(e).display}))),visibleText:await p.locator('body').innerText()});
await p.getByRole('radio',{name:'Rectangle',exact:true}).check({force:true});await p.mouse.move(400,300);await p.mouse.down();await p.mouse.move(600,450,{steps:10});await p.mouse.up();await p.keyboard.press('Meta+d');await p.mouse.click(620,400);await p.keyboard.press('Backspace');await p.screenshot({path:`${out}/${label}-delete.png`});
await p.getByRole('button',{name:/^(Main menu|Menu)$/}).click();await p.getByRole('button',{name:'Save to...',exact:true}).click();const dl=p.waitForEvent('download');await p.getByRole('button',{name:'Save to file',exact:true}).click();const download=await dl;await download.saveAs(`${out}/${label}-scene.json`);log.push({label,scene:JSON.parse(await fs.readFile(`${out}/${label}-scene.json`,'utf8'))});await context.close();}
await fs.writeFile(`${out}/probe-log.json`,JSON.stringify(log,null,2));await browser.close();
