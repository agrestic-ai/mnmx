import { chromium } from '/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const server = spawn('python3', ['-m','http.server','4378','--bind','127.0.0.1'], {stdio:'ignore'});
let browser;
try {
  for (let i=0;i<50;i++) { try { await fetch('http://127.0.0.1:4378/'); break; } catch { await new Promise(r=>setTimeout(r,100)); } }
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1200,height:800},acceptDownloads:true});
  await page.goto('http://127.0.0.1:4378/');
  await page.getByRole('radio',{name:'Text',exact:true}).click();
  await page.mouse.click(450,350);
  await page.keyboard.insertText('Hello canvas\nCafé');
  await page.keyboard.press('Escape');
  async function save() {
    await page.getByRole('button',{name:'Main menu'}).click();
    await page.getByRole('button',{name:'Save to...'}).click();
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Save to file'}).click()]);
    const stream=await download.createReadStream(); let data=''; for await(const chunk of stream)data+=chunk; return JSON.parse(data);
  }
  const first=await save(); assert.equal(first.elements.length,1); assert.equal(first.elements[0].text,'Hello canvas\nCafé'); const id=first.elements[0].id;
  await page.mouse.dblclick(470,363);
  await page.keyboard.press('Meta+A');
  await page.keyboard.insertText('Edited Ω\n第二行');
  await page.keyboard.press('Escape');
  const edited=await save(); assert.equal(edited.elements.length,1); assert.equal(edited.elements[0].id,id); assert.equal(edited.elements[0].text,'Edited Ω\n第二行');
  console.log('PASS: Unicode multiline creation and double-click edit preserve text and identity');
} finally { if(browser) await browser.close(); server.kill(); }
