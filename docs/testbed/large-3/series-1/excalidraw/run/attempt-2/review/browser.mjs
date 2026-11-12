import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {harness,draw,tool,save,live} from '../../../visible/shared.mjs';
const out=path.dirname(new URL(import.meta.url).pathname);const evidence={};
const cases=[{id:'border-delete',entry:'selection',description:'Fresh duplicate identity; geometry-based visible border deletion',run:async(p,t)=>{
await draw(p,'Rectangle',400,300,600,450);let first=live(await save(p,t))[0];await p.keyboard.press('Escape');await p.mouse.click(500,300);await p.keyboard.press('Meta+d');let pair=live(await save(p,t));assert.equal(pair.length,2);assert.notEqual(pair[0].id,pair[1].id);let copy=pair.find(e=>e.id!==first.id);await p.keyboard.press('Escape');await p.mouse.click(500+copy.x-first.x,300+copy.y-first.y);await p.screenshot({path:path.join(out,process.env.EXCALIDRAW_BASELINE_URL?'original.png':'candidate.png')});await p.keyboard.press('Backspace');let remaining=live(await save(p,t));assert.equal(remaining.length,1);assert.equal(remaining[0].id,first.id);evidence[process.env.EXCALIDRAW_BASELINE_URL?'originalSelection':'candidateSelection']={first,pair,remaining};
}},{id:'unicode-edit',entry:'text',description:'Unicode multiline replacement preserves text identity',run:async(p,t)=>{
await tool(p,'Text');await p.mouse.click(450,350);await p.keyboard.insertText('Hello Ω\n世界');await p.keyboard.press('Escape');let first=live(await save(p,t))[0];await p.keyboard.press('Escape');await p.mouse.dblclick(465,360);await p.keyboard.press('Meta+a');await p.keyboard.insertText('Edited λ\nこんにちは');await p.keyboard.press('Escape');let after=live(await save(p,t));assert.equal(after.length,1);assert.equal(after[0].id,first.id);assert.equal(after[0].text,'Edited λ\nこんにちは');evidence[process.env.EXCALIDRAW_BASELINE_URL?'originalText':'candidateText']={first,after};
}}];
const candidate=path.resolve(out,'../check/attempt-0/candidate');
const a=await harness(candidate,cases);process.env.EXCALIDRAW_BASELINE_URL='http://127.0.0.1:4318';const b=await harness(candidate,cases);await fs.writeFile(path.join(out,'browser-evidence.json'),JSON.stringify({candidate:a,original:b,evidence},null,2));
