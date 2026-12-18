import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {reading} from './reading.ts';
import {audioEndpoint} from './reading-audio.ts';

test('audio model receives pinned PCM and images in a blind turn, with a matched mute control', async t => {
  const cwd = process.cwd(), root = mkdtempSync(join(tmpdir(),'reading-listener-'));
  try {
    process.chdir(root);
    writeFileSync('film.mp4','unchanged candidate');
    writeFileSync('intent.txt','Private meaning.');
    const ffmpeg = join(root,'decoder');
    writeFileSync(ffmpeg,`#!/usr/bin/env node
const fs=require('node:fs'), args=process.argv.slice(2);
if(args.at(-1)==='pipe:1') process.stdout.write(Buffer.alloc(25*16000*2,7));
else if(args.includes('-vf')){
 fs.writeFileSync(args.at(-1).replace('%03d','001'),Buffer.from([255,216,255,217]));
 console.error('[showinfo] n: 0 pts: 0 pts_time:0');
}else console.error('Duration: 00:00:25.00\\nStream #0: Video: h264\\nStream #1: Audio: aac');
`,{mode:0o755});
    const requests: {messages:{role:string,content:{type:string,input_audio?:{format:string,data:string},image_url?:{url:string}}[]}[]}[]=[];
    t.mock.method(globalThis,'fetch',async (_url:unknown,init:RequestInit) => {
      const body=JSON.parse(String(init.body));
      assert.equal(body.model,'local-listener');
      requests.push(body);
      const reply=body.response_format.json_schema.schema.properties.reading ?
        {reading:'A study.',seen:'One picture.',heard:'Listening notes.'} : {comparison:'Compared.',edit:'',prediction:''};
      return Response.json({model:'local-listener',choices:[{finish_reason:'stop',message:{content:JSON.stringify(reply)}}]});
    });
    const args=['film.mp4','--intent','intent.txt','--ffmpeg',ffmpeg,'--audio-model','local-listener'];
    assert.throws(() => reading([...args,'--model','custom-model']), /separate local model/);
    const screening=await reading(args);
    const silent=await reading([...args,'--mute']);
    assert.ok('run' in screening && 'run' in silent);
    const delivery=JSON.parse(readFileSync(join(screening.run,'delivery.json'),'utf8'));
    const control=JSON.parse(readFileSync(join(silent.run,'delivery.json'),'utf8'));
    assert.deepEqual(control.attachments,delivery.attachments);
    assert.equal(delivery.soundtrack.seconds,25);
    assert.deepEqual(delivery.soundtrack.clips.map((clip:{start:number,end:number})=>[clip.start,clip.end]),[[0,24],[24,25]]);
    assert.equal(control.soundtrack.seconds,0);
    assert.equal(control.audioDelivered,false);
    assert.equal(requests.length,4);
    const first=requests[0]!.messages[0]!.content, muted=requests[2]!.messages[0]!.content;
    for (const i of [0,2]) {
      assert.doesNotMatch(JSON.stringify(requests[i]),/Private meaning|Compared\./);
      assert.match(JSON.stringify(requests[i+1]),/Private meaning/);
    }
    const audio=first.flatMap(part=>part.input_audio ? [part.input_audio] : []);
    assert.equal(audio.length,2);
    assert.deepEqual(first.filter(p=>p.image_url),muted.filter(p=>p.image_url));
    assert.ok(!muted.some(p=>p.input_audio));
    const retry=await reading(['--compare',screening.run]);
    assert.ok('run' in retry);
    assert.equal(requests.length,5);
    assert.ok(requests[4]!.messages[0]!.content.every(p=>p.type==='text'));
    assert.equal(readFileSync(join(retry.run,'first-reading.json'),'utf8'),readFileSync(join(screening.run,'first-reading.json'),'utf8'));
    audio.forEach((part,i)=>{
      const bytes=Buffer.from(part.data,'base64');
      assert.equal(part.format,'wav'); assert.equal(bytes.toString('ascii',0,4),'RIFF');
      assert.equal(bytes.readUInt32LE(24),16000);
      assert.equal(bytes.readUInt32LE(40),bytes.length-44);
      assert.equal(bytes[44],7);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),delivery.soundtrack.clips[i].sha256);
    });
  } finally { process.chdir(cwd); rmSync(root,{recursive:true,force:true}); }
});

test('audio reviewer accepts loopback servers and refuses remote destinations',()=>{
  assert.equal(audioEndpoint('http://[::1]:8000/v1/'),'http://[::1]:8000/v1/chat/completions');
  assert.throws(()=>audioEndpoint('https://example.com/v1'),/loopback/);
});
