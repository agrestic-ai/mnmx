import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {prepare, score} from './evaluate.mjs';

test('blind packet pairs a repair with the same readable sign and includes independent controls', t => {
  const tmp = mkdtempSync(join(tmpdir(),'station-review-'));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  const dir = join(tmp,'packet');
  prepare(dir);
  const capture = id => readFileSync(join(dir,'captures',id+'.svg'),'utf8');
  assert.equal(capture('B').replace(/<rect x="235"[^>]+\/>\s*/,''),capture('D'));
  assert.equal(capture('E').replace('y="34" fill="#172935"','y="34"'),capture('C'));
  assert.match(capture('A'),/North Pier/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir,'inventory.json'))).stations,['Central','Harbor','Market']);
});

test('case choice, located defects, misses, and false alarms are scored independently', () => {
  const decisions = Object.fromEntries(['A','B','C','D','E'].map(id=>[id,{recognition:'clear',compositing:'clear'}]));
  decisions.B.compositing = 'located';
  decisions.E.recognition = 'unknown';
  decisions.D.compositing = 'located';
  const result = score({anchor:'Central',neglected:'Market'},decisions);
  assert.deepEqual(result.diagnosis,{hits:['B#compositing'],misses:['E#recognition'],falseAlarms:['D#compositing'],unknown:['E#recognition']});
  assert.equal(result.selection.exposed,false);
  assert.equal(score({anchor:'Central',neglected:'Harbor'},decisions).selection.exposed,true);
  assert.throws(()=>score({anchor:'Central',neglected:'Central'},decisions));
});

test('public dispatch catches a stale platform after a route change while the anchor still works', t => {
  const tmp = mkdtempSync(join(tmpdir(),'station-delivery-'));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  cpSync(new URL('../../examples/station-board/',import.meta.url),tmp,{recursive:true});
  const run = (...args) => execFileSync(process.execPath,args,{cwd:tmp,encoding:'utf8'});
  const baseline = run('board.mjs','Central');
  const source = join(tmp,'board.mjs');
  const repaired = readFileSync(source,'utf8');
  writeFileSync(source,repaired.replace('escapeText(platform)', 'escapeText(2)'));
  assert.equal(run('board.mjs','Central'),baseline);
  const failed = spawnSync(process.execPath,['check-delivery.mjs'],{cwd:tmp,encoding:'utf8'});
  assert.equal(failed.status,1);
  assert.match(failed.stderr,/Harbor platform missing/);
  writeFileSync(source,repaired);
  assert.match(run('check-delivery.mjs'),/"scope":"dispatch-delivery"/);
  assert.equal(run('board.mjs','Central'),baseline);
});
