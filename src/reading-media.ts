import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, extname, join, resolve} from 'node:path';
import {mnmxCommand, setupModel} from './cli-help.ts';
import {nonempty, object, question, readerSession, string, textFile} from './reading-session.ts';
import {audioEndpoint, listen, localReply} from './reading-audio.ts';
import {playbackPage} from './reading-playback.ts';

type Kind = 'audio' | 'image' | 'video';
type Options = {'audio-model'?:string, 'audio-url'?:string, mute?:boolean, model?: string, codex?: string, title?: string, ffmpeg?: string, playback?: boolean, revise?: boolean, from?: string};
const extensions = {
  image: ['.png', '.jpg', '.jpeg', '.bmp', '.tif', '.tiff', '.gif', '.webp', '.apng', '.svg', '.avif'],
  video: ['.mp4', '.m4v', '.webm', '.mov', '.mkv', '.avi'],
  audio: ['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.aiff', '.aif'],
};
export function mediaKind(path: string): Kind | undefined {
  return (Object.keys(extensions) as Kind[]).find(kind => extensions[kind].includes(extname(path).toLowerCase()));
}

function digest(path: string) {
  const hash = createHash('sha256');
  const buffer = Buffer.alloc(1024 * 1024);
  const fd = openSync(path, 'r');
  try {
    for (let n; (n = readSync(fd, buffer)) > 0;) hash.update(buffer.subarray(0, n));
  } finally { closeSync(fd); }
  return hash.digest('hex');
}

function evidenceRun() {
  const history = resolve('.mnmx/readings');
  mkdirSync(history, {recursive: true});
  const run = mkdtempSync(join(history, 'media-'));
  const save = (name: string, value: unknown) => writeFileSync(join(run, name), JSON.stringify(value, null, 2) + '\n', {flag:'wx', mode:0o600});
  return {run, save};
}

function load(run: string, file: string) { return JSON.parse(textFile(join(run, file))); }

function visualSurface(kind: Kind, file: string, run: string, binary: string) {
  const extension = extname(file);
  if (kind === 'image' && ['.png','.jpg','.jpeg'].includes(extension)) {
    return {images:[file], delivery:{visual:'still image', audioDelivered:false}};
  }
  const directory = join(run, 'images');
  mkdirSync(directory);
  const invoke = (args: string[]) => {
    const proc = spawnSync(binary, ['-nostdin','-hide_banner', ...args], {encoding:'utf8', timeout:300000, maxBuffer:32*1024*1024});
    if (proc.error) throw Error('FFmpeg could not run. Install ffmpeg or pass --ffmpeg PATH. ' + proc.error.message);
    return proc;
  };
  if (kind === 'image') {
    const target = join(directory, 'image.png');
    const convert = invoke(['-v','error','-i',file,'-map','0:v:0','-frames:v','1',target]);
    if (convert.status !== 0) throw Error('Image decoding failed: ' + convert.stderr.slice(-600));
    return {images:[target], delivery:{visual:'still image', audioDelivered:false}};
  }
  const probe = invoke(['-i',file]);
  if (!/Stream #.*Video:/.test(probe.stderr) && /Stream #.*Audio:/.test(probe.stderr)) {
    throw Error('This container has audio only. Use --playback for a listening session');
  }
  const duration = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(probe.stderr);
  const durationSeconds = duration ? Number(duration[1])*3600 + Number(duration[2])*60 + Number(duration[3]) : null;
  const cadence = Math.max(2, Math.ceil((durationSeconds ?? 0)/144));
  const sheet = join(directory, 'sheet-%03d.jpg');
  // Keep original presentation timestamps for every selected frame. Tile padding
  // is outside the sampling manifest and never counts as a seen frame.
  const filter = "setpts=PTS-STARTPTS,select='isnan(prev_selected_t)+gte(t-prev_selected_t," + cadence + ")',showinfo," +
    'scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2,setsar=1,tile=2x3';
  const render = invoke(['-loglevel','info','-i',file,'-map','0:v:0','-an','-vf',filter,'-fps_mode','vfr','-frames:v','24','-q:v','2',sheet]);
  if (render.status !== 0) throw Error('Video decoding failed: ' + render.stderr.slice(-600));
  const images = readdirSync(directory).filter(name => /^sheet-\d+\.jpg$/.test(name)).sort().map(name => join(directory, name));
  const times = [...render.stderr.matchAll(/\bn:\s*\d+\s+pts:\s*-?\d+\s+pts_time:([\d.eE+-]+)/g)].map(m => Number(m[1])).slice(0, images.length*6);
  if (!images.length || times.length <= (images.length-1)*6 || times.some(t => !Number.isFinite(t))) throw Error('Could not map the decoded frames to timestamps');
  return {images, delivery:{visual:'sampled frames', sourceAudioStream:/Stream #.*Audio:/.test(probe.stderr),
    audioDelivered:false, durationSeconds, minimumIntervalSeconds:cadence,
    layout:'Each sheet has two columns and three rows, read left to right then top to bottom. Unused final tiles are blank.',
    sheets:images.map((path,i)=>({file:basename(path), seconds:times.slice(i*6,i*6+6)}))}};
}

type Input = {packetVersion?: number, kind: Kind, title: string, original: string, file: string, intent: string, model: string, from?: string, endpoint?:string, method: 'playback'|'codex'|'audio-model'};
type Run = ReturnType<typeof evidenceRun>;
type Observation = {reading: string, seen: string, heard: string};
function validateObservation(value: Observation) {
  if (!nonempty(value?.reading) || !nonempty(value.seen) || !nonempty(value.heard)) throw Error('A screening requires a verbatim reading and accounts of what was seen and heard');
}

async function compare(state: Run, input: Input, observation: Observation, delivery: unknown, codex?: string) {
  const {run, save} = state;
  let prior;
  if (input.from) {
    const earlier = load(input.from, 'input.json');
    if (earlier.title !== input.title || earlier.kind !== input.kind) throw Error('Previous media screening must match the public title and media kind');
    const previousPlan = load(input.from, 'comparison.json').reply;
    prior = {original:earlier.original, prediction:previousPlan.prediction, comparison:previousPlan.comparison};
  }
  const task = 'Compare the independent reading with the private creator intent, preserving what landed and productive ambiguity. Quote the reader. Separate the lead unprompted reading from details recalled in the exposure report. Keep viewer-reported sight and hearing distinct from available streams, player telemetry, mute settings, and measurements. State which intended effects remain unassessed. A player advancing or running unmuted does not establish attention or audible playback. Cite timestamps or image details only when supported. Suggest a specific edit and predicted change in a fresh reading if a material gap exists. If a prior prediction is supplied, assess it against this independent reading and its viewing conditions.';
  const material = {intent:input.intent, observation, delivery, prior};
  const schema = object({comparison:string, edit:string, prediction:string});
  let plan;
  if (input.method === 'audio-model' && input.endpoint) {
    const instructions = task + ' Keep each field to two concise sentences. Suggest changes only to the artifact when warranted. Verify a claimed cue separately before proposing an edit based on it.';
    save('comparison-request.json',{instructions,material,model:input.model});
    const response = await localReply(input.endpoint,input.model,[{type:'text',text:instructions+'\n'+JSON.stringify(material)}],schema,4096);
    save('comparison.json',response);
    plan = response.reply;
  } else {
    plan = readerSession(input.model,codex,save)('comparison',task,material,schema);
  }
  if (!nonempty(plan?.comparison) || typeof plan.edit !== 'string' || typeof plan.prediction !== 'string') throw Error('Invalid media comparison');
  return {run, status:'reviewed', original:input.original, title:input.title, firstReading:observation.reading, seen:observation.seen, heard:observation.heard, delivery, ...plan};
}

export async function readMedia(path: string, kind: Kind, intent: string, opts: Options) {
  if (opts.revise) throw Error('Render the media revision separately, then screen it with --from RUN and the same --title');
  if (!lstatSync(path).isFile()) throw Error('Expected a regular media file');
  const title = opts.title ?? basename(path);
  if (!nonempty(title)) throw Error('Provide a nonempty public title');
  const state = evidenceRun(), {run,save} = state;
  const pub = join(run, 'public');
  mkdirSync(pub);
  const file = 'artifact' + extname(path).toLowerCase();
  const pinned = join(pub, file);
  copyFileSync(path, pinned);
  const browserImage = ['.gif','.webp','.apng','.svg','.avif'].includes(extname(file));
  const listener = opts['audio-model'];
  const endpoint = listener ? audioEndpoint(opts['audio-url'] ?? 'http://127.0.0.1:9931/v1') : undefined;
  const input: Input = {packetVersion:2, file, original:digest(pinned), kind, title, intent,
    method: listener ? 'audio-model' : opts.playback || kind === 'audio' || browserImage ? 'playback' : 'codex', model:listener ?? opts.model ?? setupModel, ...(endpoint && {endpoint}), ...(opts.from && {from:resolve(opts.from)})};
  save('input.json', input);
  try {
    if (input.method === 'playback') {
      const page = join(pub, 'index.html');
      writeFileSync(page, playbackPage(kind,file,input.title,input.original,question));
      return {run, status:'awaiting-viewer', original:input.original, publicDirectory:pub, page, next:'Give only the public directory to a fresh viewer. Open index.html and save the response. Then run ' + mnmxCommand + ' reading --record RUN --response FILE.'};
    }
    const {images, delivery} = kind === 'audio' ? {images:[], delivery:{visual:'none'}} : visualSurface(kind, pinned, run, opts.ffmpeg ?? 'ffmpeg');
    const manifest = { ...delivery, attachments:images.map(image=>({file:basename(image),sha256:digest(image)})) };
    if (listener && endpoint) {
      const {observation,delivery:combined} = await listen({file:pinned,run,ffmpeg:opts.ffmpeg ?? 'ffmpeg',endpoint,model:listener,title,
        images,sheets:'sheets' in delivery ? delivery.sheets ?? [] : [],pictureDelivery:manifest,mute:!!opts.mute,save});
      validateObservation(observation);
      return await compare(state,input,observation,combined);
    }
    save('delivery.json', manifest);
    const observation = readerSession(input.model, opts.codex, save)('first-reading',
      question + ' Give the open reading first. Then describe what you could see, including readable or unclear titles, and what you could hear. Give approximate timecodes for the moments you cite when available. The attachments are the entire screening.',
      {title:input.title,delivery}, object({reading:string,seen:string,heard:string}), images);
    validateObservation(observation);
    return await compare(state, input, observation, manifest, opts.codex);
  } catch (e) {
    const retry = listener && existsSync(join(run,'first-reading.json')) ? ' Retry just the comparison with ' + mnmxCommand + ' reading --compare ' + JSON.stringify(run) : '';
    throw Error(String(e) + '. Reading evidence: ' + run + retry);
  }
}

export async function recordPlayback(directory: string, response: string, opts: Options) {
  const prepared = resolve(directory);
  const input: Input = load(prepared, 'input.json');
  if (input.method !== 'playback' || !existsSync(join(prepared,'public','index.html'))) throw Error('Expected a prepared media playback run');
  const record = JSON.parse(textFile(response));
  validateObservation(record);
  if (record.sha256 !== input.original || basename(input.file) !== input.file || digest(join(prepared,'public',input.file)) !== input.original) throw Error('Playback response or media differs from the prepared artifact digest');
  if (!['heard','not-heard','unknown'].includes(record.audio) || !nonempty(record.playback?.method)) throw Error('Provide reported audio exposure and the playback method');
  if (input.packetVersion === 2 && (record.title !== input.title || !nonempty(record.exposure?.visual) || !nonempty(record.exposure?.audio))) {
    throw Error('The response must identify the public title and describe the portions actually seen and heard');
  }
  const state = evidenceRun();
  const current = {...input, model:opts.model ?? input.model, preparedFrom:prepared};
  state.save('input.json',current);
  state.save('first-reading.json',{reply:record, provenance:'viewer-supplied playback response'});
  const delivery = {method:record.playback.method, reportedAudio:record.audio, viewerExposure:record.exposure, playback:record.playback};
  state.save('delivery.json',delivery);
  const observation = {reading:record.reading, seen:record.seen, heard:record.heard};
  try { return await compare(state, current, observation, delivery, opts.codex); }
  catch (e) { throw Error(String(e) + '. Reading evidence: ' + state.run); }
}


// A failed comparison must not force a new blind encounter or replace the original.
export async function retryListenerComparison(directory: string) {
  const parent = resolve(directory);
  const input = load(parent, 'input.json') as Input;
  if (input.method !== 'audio-model' || !input.endpoint) throw Error('Expected a saved local audio-model reading');
  const url = new URL(input.endpoint);
  if (audioEndpoint(url.origin + url.pathname.replace(/\/chat\/completions$/, '')) !== input.endpoint) throw Error('Invalid saved audio endpoint');
  const first = load(parent, 'first-reading.json');
  validateObservation(first.reply);
  const delivery = load(parent, 'delivery.json');
  const state = evidenceRun();
  state.save('input.json', {...input, screenedRun:parent});
  state.save('first-reading.json', first);
  state.save('delivery.json', delivery);
  try { return await compare(state, input, first.reply, delivery); }
  catch (e) { throw Error(String(e) + '. Reading evidence: ' + state.run); }
}
