import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {executeProbe} from '../../../packages/harness/src/probes.mjs';
import {hash} from '../../../packages/harness/src/storage.mjs';

const paintProgram = readFileSync(new URL('./paint.mjs', import.meta.url), 'utf8');

export function compile(spec) {
  if (!spec || Object.keys(spec).sort().join(',') !== 'control,sample') throw Error('Supply control and sample');
  const pair = Array.isArray(spec.control?.labels);
  const keys = pair ? 'diagram,labels' : 'diagram,label';
  for (const row of [spec.control, spec.sample]) {
    if (!row || Object.keys(row).sort().join(',') !== keys ||
        typeof row.diagram !== 'string' || !row.diagram.trim() || row.diagram.length > 8192) throw Error('Expected a bounded diagram and matching measurement kinds');
    const labels = pair ? row.labels : [row.label];
    if (!Array.isArray(labels) || labels.length !== (pair ? 2 : 1) ||
        labels.some(s=>typeof s !== 'string' || !s.trim() || s.length > 256)) throw Error('Invalid measurement labels');
    if (pair && labels[0].replace(/\s/g,'').includes(labels[1].replace(/\s/g,''))) throw Error('Labels must identify separate text');
    if (pair && labels[1].replace(/\s/g,'').includes(labels[0].replace(/\s/g,''))) throw Error('Labels must identify separate text');
  }
  return paintProgram + '\ntry { console.log(JSON.stringify(await measureLabels(process.argv[2], ' +
    JSON.stringify(spec) + '))); } catch (error) { console.log(JSON.stringify({status:"infrastructure",detail:String(error)})); }\n';
}

export async function compare(spec, {reference, candidate}, dir) {
  const program = compile(spec);
  const observed = {};
  for (const [role, target] of Object.entries({reference, candidate})) {
    observed[role] = await executeProbe(program, target, join(dir, role), {timeoutMs: 30000});
  }
  return {sha256:hash(program), program, observed};
}
