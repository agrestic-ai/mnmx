import {cpSync, mkdirSync, openSync, closeSync, fstatSync, readFileSync, constants} from 'node:fs';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {read, save} from '../../../packages/harness/src/storage.mjs';
import {compare, compile} from './evaluator.mjs';
import {executeProbe} from '../../../packages/harness/src/probes.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const liveReviewer = resolve(here, '../../../docs/testbed/scope-ledger-live-v1/adapters/review-with-scope.mjs');

export async function withBrowser(requestPath, review) {
  const request = read(requestPath), dir = dirname(requestPath);
  if (request.kind !== 'review' || !request.probes || !request.reference) throw Error('Expected an independent probe review');
  const inbox = join(dirname(request.workspace), 'browser-requests'), replies = join(dir, 'browser-results');
  mkdirSync(inbox); mkdirSync(replies);
  const targets = {reference:request.reference, candidate:join(dir,'browser-candidate')};
  cpSync(request.candidate,targets.candidate,{recursive:true});
  const chart = {diagram:'flowchart LR\nA[Start] -->|Visible| B[End]',label:'Visible'};
  const preflight = await executeProbe(compile({control:chart,sample:chart}), targets.reference, join(dir,'browser-preflight'), {timeoutMs:30000});
  if (preflight.status !== 'pass') throw Error('Browser evaluator preflight failed on original: '+preflight.detail);
  const capability = {
    preflight,
    command:[process.execPath, join(here,'client.mjs'), inbox, replies, 'SPEC.json', 'PROBE.mjs'],
    instructions:'Use this outer Chromium evaluator during review and evidence correction. Write SPEC.json with control and sample objects, each containing diagram (Mermaid source) and either label (one unique complete label for paint) or labels (two distinct strings for character-range overlap). Use the same measurement kind in both. Choose a visible positive control. Run command with your spec and a new file under request.probes. Read the original and candidate mounted measurement observations on stdout. The command writes the exact standalone program for independent admission. A launch or lookup failure is evidence uncertainty. Each execution allows eight submissions.'
  };
  const envelope = join(dir, 'browser-review-request.json');
  save(envelope, {...request, browserEvaluator:capability});
  let finished = false;
  const reviewing = Promise.resolve().then(() => review(envelope)).finally(() => { finished = true; });
  // Observe rejections while a measurement is in flight.
  reviewing.catch(() => {});
  try {
    for (let slot = 0; slot < 8 && !finished;) {
      const path = join(inbox, slot + '.json');
      let fd;
      try { fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK); }
      catch (e) { if (e.code === 'ENOENT') { await delay(100); continue; } throw e; }
      let result;
      try {
        const stat = fstatSync(fd);
        if (!stat.isFile() || stat.size > 40000) throw Error('Invalid browser measurement request');
        const spec = JSON.parse(readFileSync(fd, 'utf8'));
        result = await compare(spec, targets, join(replies, String(slot)));
      } catch (e) { result = {error:e.message}; }
      finally { closeSync(fd); }
      save(join(replies, slot++ + '.json'), result);
    }
  } finally { await reviewing; }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await withBrowser(process.argv[2], envelope => new Promise((done, reject) => {
    const child = spawn(process.execPath, [liveReviewer,'mermaid',envelope], {stdio:'inherit'});
    child.once('error', reject);
    child.once('close', code => code === 0 ? done() : reject(Error('Reviewer exited ' + code)));
  }));
}
