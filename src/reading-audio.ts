import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, join} from 'node:path';
import {object, question, string} from './reading-session.ts';

type Part = {type:'text', text:string} | {type:'image_url', image_url:{url:string}} |
  {type:'input_audio', input_audio:{format:'wav', data:string}};
type Sheet = {file:string, seconds:number[]};
type Save = (name:string, value:unknown)=>void;
const rate = 16000;
const maxSeconds = 600;

export function audioEndpoint(value: string) {
  const url = new URL(value);
  if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || !['http:','https:'].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash) throw Error('Use a loopback audio server URL, e.g. http://127.0.0.1:9931/v1');
  return url.href.replace(/\/$/,'') + '/chat/completions';
}

function wav(pcm: Buffer) {
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36 + pcm.length,4);
  header.write('WAVEfmt ',8); header.writeUInt32LE(16,16);
  header.writeUInt16LE(1,20); header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24); header.writeUInt32LE(rate*2,28);
  header.writeUInt16LE(2,32); header.writeUInt16LE(16,34);
  header.write('data',36); header.writeUInt32LE(pcm.length,40);
  return Buffer.concat([header,pcm]);
}

function audioClips(file: string, run: string, ffmpeg: string) {
  const decoded = spawnSync(ffmpeg,['-nostdin','-v','error','-i',file,'-map','0:a:0','-vn','-ac','1','-ar',String(rate),
    '-t',String(maxSeconds + 1),'-c:a','pcm_s16le','-f','s16le','pipe:1'],
    {timeout:300000,maxBuffer:rate*2*(maxSeconds+2)});
  if (decoded.error) throw decoded.error;
  if (decoded.status !== 0) throw Error('Could not decode the first audio stream: ' + decoded.stderr.toString().slice(-500));
  const pcm = decoded.stdout;
  if (!pcm.length || pcm.length % 2) throw Error('No complete PCM audio samples were decoded');
  if (pcm.length > rate*2*maxSeconds) throw Error('For audio-model screenings, split recordings over ten minutes into separate cuts');
  const directory = join(run,'audio');
  mkdirSync(directory);
  const clips: {file:string,start:number,end:number,sha256:string}[] = [];
  const chunkBytes = 24 * rate * 2;
  for (let offset=0; offset<pcm.length; offset+=chunkBytes) {
    const samples = pcm.subarray(offset,offset+chunkBytes);
    const bytes = wav(samples);
    const name = 'clip-' + String(clips.length+1).padStart(3,'0') + '.wav';
    writeFileSync(join(directory,name),bytes);
    clips.push({file:name,start:offset/(rate*2),end:(offset+samples.length)/(rate*2),
      sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  return clips;
}

export async function localReply(endpoint: string, model: string, content: Part[], schema: object, maxTokens = 2048) {
  const res = await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(600000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({model,temperature:0,seed:42,max_tokens:maxTokens,
      messages:[{role:'user',content}],response_format:{type:'json_schema',json_schema:{name:'response',strict:true,schema}}})});
  if (!res.ok) throw Error('Audio reviewer HTTP ' + res.status + ': ' + (await res.text()).slice(0,350));
  const data = await res.json() as {model?:string, usage?:unknown, truncated?:boolean, choices?:{finish_reason:string,message?:{content?:string}}[]};
  if (data.truncated) throw Error('The audio reviewer truncated the input; increase its context window or screen a shorter cut');
  const choice = data.choices?.[0];
  if (choice?.finish_reason !== 'stop' || !choice.message?.content) throw Error('Audio reviewer returned an incomplete answer (finish_reason: ' + (choice?.finish_reason ?? 'missing') + ')');
  return {model:data.model, finishReason:choice.finish_reason, usage:data.usage, reply:JSON.parse(choice.message.content)};
}

export async function listen(options: {file:string, run:string, ffmpeg:string, endpoint:string, model:string, title:string,
  images:string[], sheets:Sheet[], pictureDelivery:object, mute:boolean, save:Save}) {
  const {file,run,ffmpeg,endpoint,model,title,images,sheets,pictureDelivery,mute,save} = options;
  const clips = mute ? [] : audioClips(file,run,ffmpeg);
  const delivery = {...pictureDelivery,audioDelivered:!mute, soundtrack:{
    stream:0,encoding:'16 kHz mono PCM16 WAV',timeOrigin:'first decoded audio sample',clips,
    seconds:clips.at(-1)?.end ?? 0,condition:mute?'muted control':'original soundtrack downmixed to mono'}};
  save('delivery.json',delivery);
  const channels = [images.length ? 'Picture: sampled frames.' : 'Picture: unavailable.', mute ? 'Audio: unavailable.' : 'Audio: decoded soundtrack.'].join(' ');
  const instructions = channels + ' ' + question + ' Give your spontaneous reading first. Then describe what you could see and hear in the supplied media, noting uncertainty and moments that led to your reading. Describe audible details in your own words. Only report sounds present in the supplied waveform. Use up to three sentences per field. Distinguish the evidence from anything imagined.';
  save('first-reading-request.json',{title,instructions,model,endpoint,delivery});
  const content:Part[] = [{type:'text',text:instructions + '\nPublic title: ' + title}];
  const timeline: {time:number, parts:Part[]}[] = [];
  for (const [index,image] of images.entries()) {
    const seconds = sheets[index]!.seconds;
    timeline.push({time:seconds[0]!,parts:[{type:'text',text:'Picture samples in seconds, row by row, two columns: ' + seconds.join(', ')},
      {type:'image_url',image_url:{url:'data:image/jpeg;base64,'+readFileSync(image).toString('base64')}}]});
  }
  for (const clip of clips) {
    timeline.push({time:clip.start,parts:[{type:'text',text:'Soundtrack '+clip.start+'–'+clip.end+' seconds'},
      {type:'input_audio',input_audio:{format:'wav',data:readFileSync(join(run,'audio',basename(clip.file))).toString('base64')}}]});
  }
  for (const entry of timeline.sort((a,b)=>a.time-b.time)) content.push(...entry.parts);
  const response = await localReply(endpoint,model,content,object({reading:string,seen:images.length ? string : {type:'string',enum:['Picture unavailable.']},heard:mute ? {type:'string',enum:['Audio unavailable.']} : string}));
  save('first-reading.json',response);
  return {observation:response.reply,delivery};
}
