import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

test('align reviews only scoped user turns across providers and cites original lines', () => {
  const root = mkdtempSync(join(tmpdir(),'mnmx-align-test-'));
  try {
    const project = join(root,'project');
    mkdirSync(project);
    const env = {...process.env, CODEX_HOME:join(root,'codex'), CLAUDE_CONFIG_DIR:join(root,'claude'), PI_CODING_AGENT_DIR:join(root,'pi')};
    function log(dir:string, events:unknown[]) {
      mkdirSync(dir,{recursive:true});
      writeFileSync(join(dir,'session.jsonl'), events.map(e=>JSON.stringify(e)).join('\n')+'\n{');
    }
    const timestamp = '2026-01-01T00:00:00Z';
    const codexTurn = (message:string) => ({timestamp,type:'event_msg',payload:{type:'user_message',message}});
    log(join(env.CODEX_HOME,'sessions'), [
      {type:'session_meta',payload:{cwd:project}}, {timestamp,type:'event_msg',payload:{type:'item_completed',item:{type:'UserMessage',content:[{type:'text',text:'Export a receipt.'}]}}},
      {type:'turn_context',payload:{cwd:project+'-other'}}, codexTurn('Unrelated project'),
    ]);
    log(join(env.CLAUDE_CONFIG_DIR,'projects'), [
      {timestamp,type:'user',cwd:project,message:{role:'user',content:[{type:'tool_result',content:'internal'}]}},
      {timestamp,type:'user',cwd:project,message:{role:'user',content:'Make receipts searchable.'}},
    ]);
    log(join(env.PI_CODING_AGENT_DIR,'sessions'), [
      {type:'session',cwd:join(project,'src')},
      {timestamp,type:'message',message:{role:'assistant',content:'Discard this suggestion'}},
      {timestamp:'2026-01-02T00:00:00Z',type:'message',message:{role:'user',content:[{type:'text',text:'Search by date.'}]}},
    ]);
    const cli = fileURLToPath(new URL('./cli.ts',import.meta.url));
    const run = (...args:string[]) => {
      const result = spawnSync(process.execPath,[cli,'align',...args],{cwd:project,env,encoding:'utf8'});
      assert.equal(result.status,0,result.stderr);
      return JSON.parse(result.stdout);
    };
    log(join(env.CODEX_HOME,'sessions','scheduled'), [
      {type:'session_meta',payload:{cwd:project}},
      ...Array.from({length:100}, () => codexTurn('Repeat the scheduled check.')),
    ]);
    const preview = run('--evidence');
    assert.equal(preview.matched,103);
    assert.deepEqual(preview.evidence.map((e:{text:string})=>e.text).sort(),['Export a receipt.','Make receipts searchable.','Repeat the scheduled check.','Search by date.']);
    assert.equal(run('--evidence','--limit','3').included,3);
    assert.equal(run('--evidence','--limit','1').evidence[0].line,3);
    assert.equal(run('--since','2027-01-01','--codex','missing').status,'no-evidence');
    const fake = join(root,'codex-stub');
    writeFileSync(fake,`#!/usr/bin/env node
const fs = require('node:fs');
const input = fs.readFileSync(0,'utf8');
fs.writeFileSync(${JSON.stringify(join(root,'model'))}, process.argv[process.argv.indexOf('--model')+1]);
if (!input.includes('Search by date.') || input.includes('Unrelated project')) process.exit(1);
fs.writeFileSync(process.argv[process.argv.indexOf('--output-last-message')+1], 'Support date search [U1].');
`,{mode:0o755});
    const result = run('--codex',fake,'--since','2026-01-02');
    const chosen = () => readFileSync(join(root,'model'),'utf8');
    assert.equal(result.model,'gpt-6.3-astra');
    assert.equal(chosen(),result.model);
    assert.equal(run('--codex',fake,'--model','custom-model').model,'custom-model');
    assert.equal(chosen(),'custom-model');
    assert.equal(result.report,'Support date search [U1].');
    assert.deepEqual(result.citations,[{id:'U1',source:'pi',file:'session.jsonl',line:3,time:'2026-01-02T00:00:00Z'}]);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
