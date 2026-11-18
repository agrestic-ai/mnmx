// Runs in the reviewer sandbox. Usage is supplied in the review request.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {save, read} from '../../../packages/harness/src/storage.mjs';

const [inbox, responses, spec, program] = process.argv.slice(2);
const input = JSON.parse(readFileSync(spec, 'utf8'));
for (let slot = 0; slot < 8; slot++) {
  try { save(join(inbox, slot + '.json'), input); }
  catch (e) { if (e.code === 'EEXIST') continue; throw e; }
  const reply = join(responses, slot + '.json');
  const deadline = Date.now() + 120000;
  while (!existsSync(reply) && Date.now() < deadline) await delay(150);
  if (!existsSync(reply)) throw Error('Browser evaluator timed out');
  const result = read(reply);
  if (result.error) throw Error(result.error);
  writeFileSync(program, result.program, {flag:'wx'});
  console.log(JSON.stringify({sha256:result.sha256, observed:result.observed}));
  process.exit(0);
}
throw Error('Review has used all eight browser measurements');
