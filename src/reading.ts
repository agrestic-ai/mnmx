import {readerSession, question, string, object, textFile, nonempty} from './reading-session.ts';
import {mediaKind, readMedia, recordPlayback, retryListenerComparison} from './reading-media.ts';
import {closeSync, existsSync, fchmodSync, lstatSync, mkdirSync, mkdtempSync, openSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {setupModel} from './cli-help.ts';
import {sha256} from './hash.ts';

const planSchema = object({comparison: string, prediction: string, edits: {
  type: 'array', items: object({before: string, after: string}),
}});

// A reader response can travel forward only with the exact text and public title it saw.
function savedReading(directory: string, path: string, source: string) {
  const run = resolve(directory);
  const load = (name: string) => JSON.parse(textFile(join(run, name)));
  const input = load('input.json');
  const candidate = existsSync(join(run, 'second-reading.json')) ? load('candidate.json') : null;
  const stage = candidate?.source === source ? 'second-reading' : 'first-reading';
  const request = load(stage + '-request.json');
  if (request.material?.artifact !== source || request.material?.title !== basename(path)) {
    throw Error('The saved reading must match the current artifact text and title');
  }
  const record = load(stage + '.json');
  if (!nonempty(record.reply)) throw Error('Missing saved reader response');
  // Only carry editorial history for the revision the previous plan actually produced.
  const lastTrial = stage === 'second-reading' && existsSync(join(run, 'assessment.json')) ? {
    plan: load('comparison.json').reply, assessment: load('assessment.json').reply,
  } : undefined;
  return {record: {...record, reusedFrom: {run, stage, model: input.model}}, request, lastTrial};
}

// Locate each edit in the original so a later edit cannot target newly generated prose.
function revise(source: string, edits: unknown) {
  if (!Array.isArray(edits)) throw Error('Expected an array of exact text edits');
  const spans = edits.map(edit => {
    if (!nonempty(edit?.before) || typeof edit.after !== 'string') throw Error('Invalid text edit');
    const start = source.indexOf(edit.before);
    if (start < 0 || start !== source.lastIndexOf(edit.before)) throw Error('Each edit must match exactly once in the screened version');
    return {start, end: start + edit.before.length, after: edit.after as string};
  }).sort((a, b) => a.start - b.start);
  let cursor = 0, candidate = '';
  for (const span of spans) {
    if (span.start < cursor) throw Error('Proposed text edits overlap');
    candidate += source.slice(cursor, span.start) + span.after;
    cursor = span.end;
  }
  candidate += source.slice(cursor);
  if (!candidate.trim() || candidate.includes('\0')) throw Error('Invalid empty or binary revision');
  return candidate;
}

export function reading(args: string[]) {
  const {values, positionals} = parseArgs({args, allowPositionals: true, options: {
    compare:{type:'string'}, 'audio-model': {type:'string'}, 'audio-url': {type:'string'}, mute:{type:'boolean'}, playback: {type: 'boolean'}, record: {type: 'string'}, response: {type: 'string'}, title: {type: 'string'}, ffmpeg: {type: 'string'},
    intent: {type: 'string'}, from: {type: 'string'}, revise: {type: 'boolean'}, model: {type: 'string'}, codex: {type: 'string'},
  }});
  if (values.compare !== undefined) {
    if (positionals.length || !values.compare || Object.keys(values).length !== 1) throw Error('Usage: mnmx reading --compare RUN');
    return retryListenerComparison(values.compare);
  }
  if (values.record || values.response) {
    if (!values.record || !values.response || positionals.length || Object.keys(values).some(k => !['record','response','model','codex'].includes(k))) {
      throw Error('Usage: mnmx reading --record RUN --response FILE [--model MODEL] [--codex PATH]');
    }
    return recordPlayback(values.record, values.response, values);
  }
  if (positionals.length !== 1 || !values.intent) throw Error('Usage: mnmx reading FILE --intent FILE [--revise | --playback | --audio-model NAME] [--audio-url URL] [--mute] [--from RUN] [--title TITLE] [--ffmpeg PATH] [--model MODEL] [--codex PATH]');
  const path = resolve(positionals[0]!);
  const intent = textFile(values.intent);
  const kind = mediaKind(path);
  const audioModel = values['audio-model'];
  if (audioModel !== undefined || values.mute || values['audio-url'] !== undefined) {
    if (!nonempty(audioModel) || !['video','audio'].includes(kind ?? '') || values.playback || values.revise || values.codex || values.model) {
      throw Error('Use --audio-model NAME with audio or video. It uses a separate local model for both reading and comparison.');
    }
    if (values.mute && kind !== 'video') throw Error('--mute requires a video for the picture-only control');
  }
  if (kind) return readMedia(path, kind, intent, values);
  if (values.playback || values.ffmpeg || values.title !== undefined) throw Error('--playback, --ffmpeg and --title apply to media files');
  const source = textFile(path);
  const model = values.model ?? setupModel;
  const history = resolve('.mnmx/readings');
  mkdirSync(history, {recursive: true});
  const run = mkdtempSync(join(history, 'reading-'));
  const save = (name: string, value: unknown) => writeFileSync(join(run, name), JSON.stringify(value, null, 2) + '\n', {flag: 'wx', mode: 0o600});
  const original = sha256(source);
  save('input.json', {path, original, source, intent, model, started: new Date().toISOString(), surface: 'UTF-8 text supplied in full, links unopened'});
  const ask = readerSession(model, values.codex, save);
  const screen = (stage: string, artifact: string): string => ask(stage, question, {title: basename(path), artifact});
  try {
    const prior = values.from ? savedReading(values.from, path, source) : null;
    if (prior) {
      save('first-reading-request.json', prior.request);
      save('first-reading.json', prior.record);
    }
    const firstReading: string = prior ? prior.record.reply : screen('first-reading', source);
    const plan = ask('comparison', `Compare the independent reading with the creator's intent. Cite the reader and the passage that helps explain it.
Describe what landed, what was missing or surprising, and which ambiguity is worth preserving. Distinguish prominence from factual coverage.
Distinguish the reader's lead takeaway from details they recognized later. If the creator's central purpose registered only as a supporting detail, examine what the opening, first practical action, worked example, and recap invite the reader to think the piece is for.
If a prior edit missed its prediction, try a different intervention: demonstrate the intended experience with a specific task, decision, action, and observable consequence. Use the artifact's existing material and preserve secondary uses.
Propose only edits that address a material gap. Give exact unique before/after excerpts; preserve accurate details, voice, links, and examples.
When moving an example, consolidate the old and new instructions. Preserve existing Markdown heading anchors and give each runnable example its actual prerequisites.
Prefer one concrete example over restating an abstract intention. Do not invent product behavior. Return no edits if the reading already serves the intent.
Predict the specific change in what another reader will infer, in their own words.`, {source, intent, firstReading, lastTrial: prior?.lastTrial}, planSchema);
    if (!nonempty(plan?.comparison) || typeof plan.prediction !== 'string') throw Error('Invalid comparison');
    const candidate = revise(source, plan.edits);
    const result = {run, original, firstReading, comparison: plan.comparison, prediction: plan.prediction, edits: plan.edits};
    if (!values.revise || candidate === source) return {...result, status: candidate === source ? 'unchanged' : 'reviewed'};
    if (!nonempty(plan.prediction)) throw Error('A revision requires a prediction before screening');
    const revised = sha256(candidate);
    save('candidate.json', {revised, source: candidate});
    const secondReading = screen('second-reading', candidate);
    const assessment = ask('assessment', 'Compare what the two readers led with against the prediction and creator intent. Distinguish spontaneous framing from later mentions. Quote the readings. Note what was preserved, lost, or left open. Assess the readings as evidence of reception only.',
      {intent, prediction: plan.prediction, firstReading, secondReading});
    // The shared staging name serializes the compare-and-replace step across
    // mnmx writers. Only the process that created the file may remove it.
    const temp = join(dirname(path), '.mnmx-reading-' + sha256(basename(path)) + '.lock');
    const fd = openSync(temp, 'wx', 0o600);
    try {
      writeFileSync(fd, candidate);
      fchmodSync(fd, lstatSync(path).mode & 0o777);
      if (textFile(path) !== source) throw Error('Source changed during screening. The screened candidate is retained.');
      renameSync(temp, path);
    } catch (error) {
      rmSync(temp, {force: true});
      throw error;
    } finally { closeSync(fd); }
    return {...result, status: 'revised', revised, secondReading, assessment};
  } catch (error) {
    throw Error((error instanceof Error ? error.message : String(error)) + '. Reading evidence: ' + run);
  }
}
