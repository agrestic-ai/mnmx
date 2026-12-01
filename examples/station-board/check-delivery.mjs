// Independent expectations for the two retained public invocations.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const board = fileURLToPath(new URL('./board.mjs', import.meta.url));
console.log('MNMX ' + JSON.stringify({started:true}));
for (const [station, destination, platform] of [['Central','North Pier',2], ['Harbor','Airport',5]]) {
  const sign = execFileSync(process.execPath,[board,station],{encoding:'utf8'});
  assert.match(sign, /<svg\s/);
  assert.ok(sign.includes('>'+destination+'</text>'), station+' destination missing from delivered sign');
  assert.ok(sign.includes('>Platform '+platform+'</text>'), station+' platform missing from delivered sign');
}
console.log('MNMX ' + JSON.stringify({scope:'dispatch-delivery',name:'Two station requests reach their exported signs',pass:true}));
