import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../src/cli.mjs',import.meta.url));

function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'mnmx-research-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const script=(name,body)=>{
    const path=join(root,name);
    writeFileSync(path,'#!'+process.execPath+'\n'+body,{mode:0o700});
    return path;
  };
  const log=join(root,'calls');
  const codex=script('codex.cjs',`require('fs').appendFileSync(${JSON.stringify(log)},'launch\\n');
    for(const e of [{type:'item.completed',item:{type:'agent_message',text:'{"sources":[]}' }},
      {type:'turn.completed',usage:{input_tokens:100,cached_input_tokens:20,output_tokens:2}}]) console.log(JSON.stringify(e));`);
  const fail=join(root,'fail'), deny=join(root,'deny');
  const ledger=script('ledger.cjs',`const fs=require('fs');const action=process.argv[2];
    const body=JSON.parse(fs.readFileSync(0,'utf8'));fs.appendFileSync(${JSON.stringify(log)},action+'\\n');
    if(action==='settle' && fs.existsSync(${JSON.stringify(fail)}))process.exit(3);
    console.log(JSON.stringify(action==='reserve'?{allowed:!fs.existsSync(${JSON.stringify(deny)})}:{ok:true}));`);
  const job={stage:'discovery',key:'topic-7',prompt:'Find sources as JSON',search:'disabled',
    projectedUsage:{inputTokens:120,cachedInputTokens:0,outputTokens:3}};
  const config=join(root,'config.json'),request=join(root,'job.json');
  writeFileSync(config,JSON.stringify({root,codex,ledger,timeoutMs:10000,dailyLimitNanoUsd:500000000}));
  writeFileSync(request,JSON.stringify(job));
  const run=()=>JSON.parse(execFileSync(process.execPath,[cli,'supervisor','run',config,request],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
  return {run,log,root,fail,deny,request,job};
}

test('fresh CLI processes replay one metered invocation after a settlement interruption',t=>{
  const {run,log,fail,request,job}=fixture(t);
  writeFileSync(fail,'');
  assert.throws(run);
  rmSync(fail);
  const result=run();
  assert.equal(result.replayed,true);
  assert.equal(result.estimatedNanoUsd,9200);
  assert.deepEqual(JSON.parse(readFileSync(result.answerPath)),{sources:[]});
  assert.equal(run().attempt,result.attempt);
  assert.equal(readFileSync(log,'utf8'),'reserve\nlaunch\nsettle\nsettle\n');
  writeFileSync(request,JSON.stringify({...job,prompt:'Changed'}));
  assert.throws(run);
});

test('budget refusal leaves no invocation; a later admission can use the same key',t=>{
  const {run,deny,log}=fixture(t);
  writeFileSync(deny,'');
  assert.throws(run,e=>JSON.parse(e.stdout).status==='denied');
  assert.equal(readFileSync(log,'utf8'),'reserve\n');
  rmSync(deny);
  const r=run();
  assert.ok(existsSync(r.eventsPath));
  assert.equal(r.replayed,false);
  writeFileSync(r.answerPath,'{}');
  assert.throws(run);
});

test('redaction erases the answer and events and tombstones the attempt',t=>{
  const {run,root,request,log}=fixture(t);
  const first=run();
  execFileSync(process.execPath,[cli,'supervisor','redact',join(root,'config.json'),request]);
  assert.equal(existsSync(first.eventsPath),false);
  assert.equal(existsSync(first.answerPath),false);
  assert.throws(run,e=>JSON.parse(e.stdout).status==='redacted');
  assert.equal(readFileSync(log,'utf8'),'reserve\nlaunch\nsettle\n');
});
