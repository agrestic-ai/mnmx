import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/4XkAAAAASUVORK5CYII=', 'base64');
const intent = 'The confidential creator intention.';
const withProject = (fn: (root:string, command:(...args:string[])=>ReturnType<typeof invoke>)=>void) => {
  const root = mkdtempSync(join(tmpdir(), 'media-test-'));
  writeFileSync(join(root,'private.txt'),intent);
  writeFileSync(join(root,'still.png'), png);
  const viewer = join(root,'fixture');
  writeFileSync(viewer, `#!/usr/bin/env node
const fs=require('node:fs'), args=process.argv.slice(2), prompt=fs.readFileSync(0,'utf8');
fs.appendFileSync(${JSON.stringify(join(root,'models'))},args[args.indexOf('--model')+1]+'\\n');
const schema=JSON.parse(fs.readFileSync(args[args.indexOf('--output-schema')+1]));
let reply;
if(schema.properties.reading) {
  if(prompt.includes('confidential') || !args.includes('--image')) process.exit(3);
  const img=args[args.indexOf('--image')+1];
  const b=fs.readFileSync(img);
  if (b.subarray(1,4).toString()!=='PNG' && !(b[0]===255 && b[1]===216)) process.exit(4);
  reply={reading:'A small mark.', seen:'One image.', heard:'Nothing heard.'};
} else {
  if (!prompt.includes('confidential')) process.exit(5);
  reply={comparison:'The account was compared.', edit:'',prediction:'Another viewer might notice the mark.'};
}
fs.writeFileSync(args[args.indexOf('--output-last-message')+1],JSON.stringify(reply));
console.log(JSON.stringify({type:'thread.started',thread_id:'fixture'}));
console.log(JSON.stringify({type:'turn.completed'}));`, {mode:0o755});
  try { fn(root,(...args)=>invoke(root,...args,'--codex',viewer)); }
  finally { rmSync(root,{recursive:true,force:true}); }
};
function invoke(root:string,...args:string[]) {
  const r=spawnSync(process.execPath,[cli,'reading',...args],{cwd:root,encoding:'utf8'});
  return {status:r.status, output:r.status===0 ? JSON.parse(r.stdout) : null, error:r.stderr};
}

test('image screening supplies pixels without private intent and pins the exact delivery',()=>withProject((root,cmd)=>{
  const r=cmd('still.png','--title','Study','--intent','private.txt');
  assert.equal(r.status,0,r.error);
  const {original,delivery,run}=r.output;
  assert.equal(original,createHash('sha256').update(png).digest('hex'));
  assert.equal(delivery.attachments[0].sha256,original);
  assert.equal(delivery.audioDelivered,false);
  assert.equal(JSON.parse(readFileSync(join(run,'first-reading.json'),'utf8')).reply.reading,'A small mark.');
  const next=cmd('still.png','--title','Study','--intent','private.txt','--from',run,'--model','custom-model');
  assert.equal(next.status,0,next.error);
  assert.deepEqual(readFileSync(join(root,'models'),'utf8').trim().split('\n'),
    ['gpt-6.3-astra','gpt-6.3-astra','custom-model','custom-model']);
  const request=readFileSync(join(next.output.run,'first-reading-request.json'),'utf8');
  assert.doesNotMatch(request,/confidential|Another viewer|A small mark/);
  assert.match(readFileSync(join(next.output.run,'comparison-request.json'),'utf8'),/Another viewer/);
}));

test('audio handoff keeps the packet public and rejects a mismatched delivery before comparison',()=>withProject((root,cmd)=>{
  const audio=join(root,'demo.wav');
  writeFileSync(audio,Buffer.from('524946460000000057415645','hex'));
  const packet=cmd('demo.wav','--intent','private.txt','--title','Track');
  assert.equal(packet.status,0,packet.error);
  assert.equal(packet.output.status,'awaiting-viewer');
  assert.match(packet.output.next,/run npx --no-install mnmx reading --record/);
  const pub=packet.output.publicDirectory;
  assert.deepEqual(readdirSync(pub).sort(),['artifact.wav','index.html']);
  assert.doesNotMatch(readFileSync(packet.output.page,'utf8'),/confidential|private.txt|media-test-/);
  const file=join(root,'result.json');
  const record={sha256:packet.output.original,title:'Track',exposure:{visual:'Audio player only',audio:'0–1 seconds'},reading:'An abrupt end.',seen:'Audio only.',audio:'heard',heard:'A single tone.',
    playback:{method:'adapter',playedRanges:[[0,1]]}};
  writeFileSync(file,JSON.stringify({...record,sha256:'wrong'}));
  assert.match(cmd('--record',packet.output.run,'--response',file).error,/digest/);
  writeFileSync(file,JSON.stringify(record));
  const r=cmd('--record',packet.output.run,'--response',file);
  assert.equal(r.status,0,r.error);
  assert.equal(r.output.heard,record.heard);
  assert.equal(r.output.delivery.reportedAudio,'heard');
  writeFileSync(join(pub,'artifact.wav'),'changed');
  assert.match(cmd('--record',packet.output.run,'--response',file).error,/digest/);
}));

const ffmpeg = process.env.MNMX_TEST_FFMPEG ?? 'ffmpeg';
const haveDecoder = spawnSync(ffmpeg, ['-version'], {stdio:'ignore'}).status === 0;
test('video delivery records the timestamps actually decoded and separates the source audio stream', {skip:!haveDecoder}, () => withProject((root,cmd)=>{
  const made=spawnSync(ffmpeg,['-loglevel','error','-f','lavfi','-i','color=red:s=80x60:r=4:d=5',
    '-f','lavfi','-i','sine=duration=5','-c:v','mpeg4','-c:a','aac',join(root,'film.mp4')],{encoding:'utf8'});
  assert.equal(made.status,0,made.stderr);
  const result=cmd('film.mp4','--intent','private.txt','--ffmpeg',ffmpeg);
  assert.equal(result.status,0,result.error);
  const delivery=result.output.delivery;
  assert.equal(delivery.sourceAudioStream,true);
  assert.equal(delivery.audioDelivered,false);
  assert.deepEqual(delivery.sheets[0].seconds,[0,2,4]);
  assert.equal(delivery.attachments.length,1);
}));
