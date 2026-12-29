import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runAgent} from '../src/agents.mjs';

const read = file => JSON.parse(readFileSync(file,'utf8'));

// Run the Claude Code adapter against a program that prints one saved result and, like Claude Code, exits with 1 after an error.
async function claude(t, kind, result, request = {}) {
  const root = mkdtempSync(join(tmpdir(),'mnmx-agents-'));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const executable = join(root,'claude'), dir = join(root,'run');
  mkdirSync(dir);
  writeFileSync(executable,'#!/usr/bin/env node\nconsole.log('+JSON.stringify(JSON.stringify({subtype:'success',is_error:false,...result}))+');\nprocess.exitCode='+(result.is_error ? 1 : 0)+';\n',{mode:0o755});
  const reported = [], refused = [];
  const failure = await runAgent({type:'claude',executable},{kind,workspace:root,responsePath:join(dir,'response.json'),...request},
    {type:'object'},'prompt',{cwd:root,dir,timeoutMs:20000,onUsage:tokens=>reported.push(tokens),onRefused:tools=>refused.push(...tools)}).then(()=>null,error=>error);
  const {command} = read(join(dir,'invocation.json'));
  const settings = command.includes('--settings') ? JSON.parse(command[command.indexOf('--settings')+1]) : null;
  return {reported,refused,failure,command,settings,response:failure ? null : read(join(dir,'response.json')),usage:read(join(dir,'usage.json')).tokens};
}

test('Claude Code may read exactly the evidence folders that the request names',async t=>{
  const {settings,command} = await claude(t,'critique-plan',{structured_output:{summary:'ok'}},{
    goalCatalog:'/work/.git/history/run-b/project-goals.json', artifactManifest:'/work/.git/history/run-b/artifacts.json',
    captures:{'capture:1':{path:'/work/.git/history/run-a/captures/1'}},
    reviews:[{evidence:[{path:'/etc/passwd'}]}]});
  assert.deepEqual(settings,{permissions:{allow:['Read(//work/.git/history/run-b/**)','Read(//work/.git/history/run-a/captures/**)']}});
  assert.deepEqual(command.slice(command.indexOf('--allowedTools')+1),['Read(./**)','Glob','Grep','StructuredOutput']);
  assert.equal((await claude(t,'critique-plan',{structured_output:{summary:'ok'}})).settings,null);
});

test('a path with pattern characters gives a rule for that path alone',async t=>{
  const {settings,command} = await claude(t,'critique-review',{structured_output:{summary:'ok'}},
    {goalCatalog:'/My Work (old), x/a*b?[c]!#\\d/project-goals.json'});
  assert.deepEqual(settings.permissions.allow,['Read(//My Work \\(old\\), x/a\\*b\\?\\[c\\]\\!\\#\\\\d/**)']);
  // Claude Code stops before the first request when an --allowedTools value looks like a prompt.
  assert.ok(command.slice(command.indexOf('--allowedTools')+1).every(value=>!value.includes(' ')));
});

test('Claude Code token use includes cached input and every model',async t=>{
  const usage = {input_tokens:6,cache_read_input_tokens:34084,cache_creation_input_tokens:21378,output_tokens:4653};
  const answer = {structured_output:{summary:'ok'}};
  const main = {inputTokens:6,cacheReadInputTokens:34084,cacheCreationInputTokens:21378,outputTokens:4653};
  const helper = {inputTokens:10,cacheReadInputTokens:0,cacheCreationInputTokens:5,outputTokens:7};
  const single = {inputTokens:55468,cachedInputTokens:34084,outputTokens:4653};
  assert.deepEqual((await claude(t,'critique-plan',{...answer,usage})).reported,[single]);
  const both = await claude(t,'critique-plan',{...answer,usage,modelUsage:{main,helper}});
  assert.deepEqual(both.usage,{inputTokens:55483,cachedInputTokens:34084,outputTokens:4660});
  // An unsuccessful session has used its tokens too.
  const failed = await claude(t,'critique-plan',{usage,is_error:true});
  assert.match(failed.failure.message,/^Process failed: 1; evidence: /);
  assert.deepEqual(failed.usage,single);
  for (const invalid of [{},{usage:{...usage,output_tokens:undefined}},{usage:{...usage,input_tokens:-1}},{usage:{...usage,cache_read_input_tokens:null}},{usage,modelUsage:{main:{...main,outputTokens:'7'}}}]) {
    assert.deepEqual((await claude(t,'critique-plan',{...answer,...invalid})).reported,[null],JSON.stringify(invalid));
  }
});

test('a failed Claude Code session says what Claude Code said and names each refused tool once',async t=>{
  const edit = {tool_name:'Edit',tool_input:{file_path:'/work/README.md'}};
  const permission_denials = [edit,edit,{tool_name:'Bash',tool_input:{command:'git push'}}];
  const attempt = {summary:'s',verified:false,verification:'Could not edit.'};
  const answered = await claude(t,'critique-implement',{permission_denials,structured_output:attempt});
  assert.deepEqual(answered.response,attempt);
  assert.deepEqual([...new Set(answered.refused)],['Edit on /work/README.md','Bash on git push']);
  for (const is_error of [true,false]) {
    const {failure} = await claude(t,'critique-implement',{permission_denials,is_error,result:'I had to stop.'});
    assert.match(failure.message,is_error ? /^Process failed: 1; evidence: .*\nClaude Code said: I had to stop\.\n/ : /structured response: I had to stop\.; see .*stdout\.log\n/);
    assert.match(failure.message,/\nClaude Code refused Edit on \/work\/README\.md; Bash on git push\. .*settings\.json/);
  }
});
