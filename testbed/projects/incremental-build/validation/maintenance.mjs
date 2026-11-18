import {readFile} from 'node:fs/promises';
import {a, execute} from './shared.mjs';

const cases = JSON.parse(await readFile(new URL('./maintenance-cases.json', import.meta.url)));
const rows = await execute(process.argv[2], cases, [
  async ({createBuilder}) => {
    const ids = Array.from({length: 20000}, (_, index) => `node-${index}`);
    const nodes = ids.map((id, index) => ({
      id,
      source: id,
      deps: index ? [ids[index - 1]] : [],
    }));
    const target = ids.at(-1);
    let calls = 0;
    const builder = createBuilder({nodes, compile({source}) {
      calls++;
      return source;
    }});

    const first = await builder.build([target]);
    a.deepEqual(first.built, ids);
    a.deepEqual(first.outputs, {[target]: target});
    a.equal(calls, ids.length);
    const second = await builder.build([target]);
    a.deepEqual(second.reused, ids);
    a.deepEqual(second.built, []);
    a.equal(calls, ids.length);

    builder.update(ids[0], {deps: [target]});
    await a.rejects(builder.build([target]), {code: 'CYCLE'});
    a.equal(calls, ids.length);
    a.deepEqual(builder.snapshot(), first.outputs);
  },
]);
console.log(JSON.stringify(rows));
