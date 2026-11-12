import {chromium} from '/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1200,height:800},acceptDownloads:true});
await page.goto('http://127.0.0.1:8765');
const radio=n=>page.getByRole('radio',{name:n,exact:true});
async function drag(x,y,xx,yy){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(xx,yy,{steps:5});await page.mouse.up()}
async function download(which,button){await page.getByRole('button',{name:'Main menu'}).click();await page.getByRole('button',{name:which,exact:true}).click();let promise=page.waitForEvent('download');await page.getByRole('button',{name:button,exact:true}).click();let d=await promise;return await fs.readFile(await d.path(),'utf8')}
async function scene(){return JSON.parse(await download('Save to...','Save to file'))}
await radio('Rectangle').check();await drag(400,300,600,450);
await radio('Ellipse').check();await drag(800,500,700,400);
await radio('Line').check();await drag(400,550,520,500);
await radio('Arrow').check();await drag(600,550,700,600);
await radio('Diamond').check();await drag(850,250,950,350);
let data=await scene();assert.equal(data.elements.length,5);assert.deepEqual([data.elements[1].x,data.elements[1].y,data.elements[1].width,data.elements[1].height],[700,400,100,100]);assert.deepEqual(data.elements[2].points,[[0,0],[120,-50]]);assert.equal(data.elements[3].endArrowhead,'arrow');
await page.keyboard.press('Meta+a');await page.keyboard.press('Meta+d');data=await scene();assert.equal(data.elements.length,10);assert.equal(new Set(data.elements.map(e=>e.id)).size,10);await page.keyboard.press('Backspace');assert.equal((await scene()).elements.length,5);await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal((await scene()).elements.length,10);await page.getByRole('button',{name:'Redo',exact:true}).click();assert.equal((await scene()).elements.length,5);
await radio('Text').check();await page.mouse.click(400,650);await page.getByRole('textbox',{name:'Text editor'}).fill('Hello 世界\nSecond line');await page.keyboard.press('Escape');data=await scene();let t=data.elements.at(-1);assert.equal(t.text,'Hello 世界\nSecond line');await page.mouse.dblclick(410,660);await page.keyboard.press('Meta+a');await page.keyboard.type('Changed');await page.keyboard.press('Escape');data=await scene();assert.equal(data.elements.at(-1).id,t.id);assert.equal(data.elements.at(-1).text,'Changed');
let before=JSON.stringify(data.elements);let transform=await page.locator('#viewport').getAttribute('transform');await page.getByRole('button',{name:'Zoom in'}).click();assert.notEqual(await page.locator('#viewport').getAttribute('transform'),transform);assert.equal(await page.getByRole('button',{name:'Reset zoom'}).textContent(),'110%');await radio('Hand (panning tool) — H').check();await drag(600,400,650,430);assert.equal(JSON.stringify((await scene()).elements),before);await page.getByRole('button',{name:'Reset zoom'}).click();
let svg=await download('Export image...','Export to SVG');assert.match(svg,/<svg/);assert.match(svg,/viewBox=/);assert.match(svg,/Changed/);assert.equal(await page.evaluate(s=>new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror')===null,svg),true);
await page.getByRole('button',{name:'Main menu'}).click();let chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Open',exact:true}).click();await (await chooser).setFiles(fileURLToPath(new URL('./fixture.excalidraw',import.meta.url)));data=await scene();assert.equal(data.elements.length,1);assert.equal(data.elements[0].id,'example-rectangle');assert.equal(data.elements[0].width,200);await radio('Selection').check();await drag(392,340,422,370);data=await scene();assert.deepEqual([data.elements[0].x,data.elements[0].y],[422,322]);await drag(622,472,672,502);data=await scene();assert.deepEqual([data.elements[0].width,data.elements[0].height],[250,180]);console.log('Browser behavior checks passed');await browser.close();
