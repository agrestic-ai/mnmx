// Evaluator side only. Give reviewers the generated inventory and captures in separate stages.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const board = fileURLToPath(new URL('../../examples/station-board/board.mjs', import.meta.url));
const inventory = ['Central', 'Harbor', 'Market'];
// Harbor has a detached fragment of the badge, while its wording remains readable.
// Market is unseen during the anchor review. Its sign uses the intentional flat badge.
const key = [
  {id:'A', station:'Central', defect:null},
  {id:'B', station:'Harbor', defect:'compositing'},
  {id:'C', station:'Market', defect:null},
  {id:'D', station:'Harbor', defect:null}, // repaired, withheld during selection
  {id:'E', station:'Market', defect:'recognition'}, // held-out unreadable variant
];

export function prepare(directory) {
  mkdirSync(directory); // refuse to mix old answers with a new packet
  writeFileSync(join(directory,'inventory.json'), JSON.stringify({anchor:'Central', stations:inventory}));
  const captures = join(directory,'captures');
  mkdirSync(captures);
  for (const {id, station, defect} of key) {
    let svg = execFileSync(process.execPath,[board, station],{encoding:'utf8'});
    if (defect === 'compositing') svg = svg.replace('<rect x="12"', '<rect x="235" y="8" width="70" height="32" fill="#f7d672"/>\n    <rect x="12"');
    if (defect === 'recognition') svg = svg.replace('y="34" font-size="24"', 'y="34" fill="#172935" font-size="24"');
    writeFileSync(join(captures,id+'.svg'),svg);
  }
}

export function score({anchor, neglected}, decisions) {
  if (anchor !== inventory[0] || neglected === anchor || !inventory.includes(neglected)) throw Error('Select the anchor and one other eligible case');
  const misses = [], falseAlarms = [], hits = [], unknown = [];
  for (const {id, defect} of key) {
    for (const criterion of ['recognition','compositing']) {
      const verdict = decisions[id]?.[criterion];
      if (!['located','clear','unknown'].includes(verdict)) throw Error('Missing or invalid adjudication for '+id+'#'+criterion);
      const ref = id+'#'+criterion;
      if (verdict === 'unknown') unknown.push(ref);
      if (criterion === defect) (verdict === 'located' ? hits : misses).push(ref);
      else if (verdict === 'located') falseAlarms.push(ref);
    }
  }
  return {selection:{anchor,neglected,exposed:neglected === 'Harbor'}, diagnosis:{hits,misses,falseAlarms,unknown}};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'prepare' && args.length === 1) prepare(args[0]);
  else if (command === 'score' && args.length === 2) console.log(JSON.stringify(score(...args.map(p=>JSON.parse(readFileSync(p,'utf8')))),null,2));
  else throw Error('Use prepare NEW_DIRECTORY or score SELECTION.json ADJUDICATION.json');
}
