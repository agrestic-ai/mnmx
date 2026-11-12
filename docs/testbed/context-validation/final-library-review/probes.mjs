import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';

const [project, root, mode, caseId] = process.argv.slice(2);
const sourceEntry = ['dlv', 'p-retry', 'p-timeout'].includes(project) ? 'index.js' : 'src/index.js';
const useNativeModule = mode === 'candidate' || ['p-retry', 'p-timeout'].includes(project);
const entry = join(root, mode === 'candidate' ? 'index.js' : sourceEntry);
const moduleUrl = useNativeModule
  ? pathToFileURL(entry)
  : 'data:text/javascript;base64,' + await readFile(entry, 'base64');
const api = await import(moduleUrl);

const checks = [];

function check(id, requirement, test, ambiguity) {
  if (!caseId || caseId === id) checks.push({id, requirement, test, ambiguity});
}

if (project === 'dlv') {
  check('A01', 'dlv-core#array-path', () => {
    const reference = Object.freeze({found: true});
    const input = Object.freeze({a: Object.freeze({'': Object.freeze([Object.freeze({'b.c': reference})])})});
    const path = Object.freeze(['a', '', 0, 'b.c']);
    assert.equal(api.default(input, path, {}), reference);
  });
}

if (project === 'dset') {
  check('A02', 'dset-core#arrays', () => {
    for (const key of [2 ** 32 - 1, '4294967295', 2 ** 54, '18014398509481984']) {
      const input = {sibling: {}};
      const originalSibling = input.sibling;
      const value = {};
      assert.equal(api.dset(input, ['outer', key, 'leaf'], value), undefined);
      assert(Array.isArray(input.outer));
      assert.equal(input.outer.length, 0);
      assert.equal(input.outer[key].leaf, value);
      assert.equal(input.sibling, originalSibling);
    }
  });
}

if (project === 'flattie') {
  check('A03', 'flattie-core#glue, flattie-core#holes', () => {
    const leaf = () => {};
    const arr = Object.freeze([, Object.freeze({'': leaf}), undefined, null]);
    const input = Object.freeze({'': Object.freeze({group: arr})});
    assert.deepEqual(api.flattie(input, '/'), {'group/1/': leaf});
    assert.deepEqual(api.flattie(input, '/', true), {
      'group/0': undefined,
      'group/1/': leaf,
      'group/2': undefined,
      'group/3': null,
    });
  });
  check('A04', 'flattie-core#arrays', () => {
    const input = [1];
    input.tag = {label: 'nested'};
    return api.flattie({input});
  }, 'The bundle names nested string keys and array indices without defining the treatment of additional array properties.');
}

if (project === 'klona') {
  check('A05', 'klona-core#typed-array', () => {
    const input = new Float64Array(2);
    const bits = new BigUint64Array(input.buffer);
    bits[0] = 0x7ff800000000a5a5n;
    bits[1] = 0x8000000000000000n;
    const clone = api.klona(input);
    assert(clone instanceof Float64Array);
    assert.notEqual(clone.buffer, input.buffer);
    const clonedBits = new BigUint64Array(clone.buffer, clone.byteOffset, clone.length);
    assert.deepEqual([...clonedBits], [...bits]);
    clonedBits[0] = 0n;
    assert.equal(bits[0], 0x7ff800000000a5a5n);
  });
  check('A06', 'klona-core#date, klona-core#map', () => {
    const foreign = runInNewContext('({date: new Date(123), map: new Map([[{id: 1}, {value: 2}]])})');
    const clone = api.klona(foreign);
    const observe = callback => {
      try { return callback(); }
      catch (error) { return error.name; }
    };
    return {
      dateTimestamp: observe(() => Date.prototype.getTime.call(clone.date)),
      mapSize: observe(() => [...Map.prototype.keys.call(clone.map)].length),
    };
  }, 'The stated supported types are Date and Map; the bundle does not specify cross-realm inputs. This probe records behavior when the values come from node:vm.');
}

if (project === 'p-timeout') {
  const timeout = api.default;
  check('A07', 'p-timeout-abort#abort', async () => {
    const input = Promise.withResolvers();
    const controller = new AbortController();
    const reason = {reason: 'abort'};
    controller.abort(reason);
    const result = timeout(input.promise, {milliseconds: 10, signal: controller.signal});
    await assert.rejects(result, error => error === reason);
    input.reject(new Error('input rejected after wrapper returned'));
    await new Promise(resolve => setImmediate(resolve));
  });
  check('A08', 'p-timeout-cancel#cancel, p-timeout-fallback#fallback', async () => {
    const input = Promise.withResolvers();
    const failure = new Error('fallback error');
    let expire;
    let cancelled = 0;
    input.promise.cancel = function () {
      assert.equal(this, input.promise);
      cancelled++;
    };
    const result = timeout(input.promise, {
      milliseconds: 20,
      customTimers: {setTimeout(fn) { expire = fn; return {}; }, clearTimeout() {}},
      fallback() { throw failure; },
    });
    expire();
    await assert.rejects(result, error => error === failure);
    assert.equal(cancelled, 1);
  });
  check('A09', 'p-timeout-abort#abort, p-timeout-fallback#fallback', async () => {
    const input = Promise.withResolvers();
    const controller = new AbortController();
    let expire;
    const result = timeout(input.promise, {
      milliseconds: 20,
      signal: controller.signal,
      customTimers: {setTimeout(fn) { expire = fn; return {}; }, clearTimeout() {}},
      fallback() {
        controller.abort('fallback requested abort');
        return 'fallback value';
      },
    });
    expire();
    return result.then(value => ({value}), reason => ({reason}));
  }, 'The bundle leaves precedence open when the fallback itself aborts before returning.');
}

if (project === 'tinydate') {
  check('A10', 'tinydate-format#date-tokens', () => {
    const render = api.default('{YYYY}/{YY}/{MM}/{DD}');
    assert.equal(render(new Date(1901, 0, 2)), '1901/01/01/02');
    assert.equal(render(new Date(1001, 0, 2)), '1001/01/01/02');
  });
  check('A11', 'tinydate-custom#custom-token', () => {
    const date = new Date(2025, 0, 2);
    const dictionary = Object.freeze({
      toString(value) { assert.equal(value, date); return 'custom'; },
    });
    assert.equal(api.default('{toString} {DD} }', dictionary)(date), 'custom 02 }');
  });
  check('A12', 'tinydate-format#unknown-token, tinydate-format#literal-text', () => {
    try { return api.default('left {!!!} right')(new Date(2025, 0, 2)); }
    catch (error) { return error.name; }
  }, 'The bundle does not define which punctuation-only brace pairs are recognized tokens.');
}

if (project === 'p-retry') {
  const retry = api.default;
  const turn = () => new Promise(resolve => setImmediate(resolve));
  check('A13', 'p-retry-hook#hook, p-retry-type-error#type-error', async () => {
    const failure = new TypeError('terminal error');
    const gate = Promise.withResolvers();
    const order = [];
    const result = retry(() => {
      order.push('attempt');
      throw failure;
    }, {
      retries: 3,
      minTimeout: 1,
      async onFailedAttempt(context) {
        const {error, attemptNumber, retriesLeft, retriesConsumed, retryDelay} = context;
        assert.equal(error, failure);
        assert.deepEqual([attemptNumber, retriesLeft, retriesConsumed, retryDelay], [1, 3, 0, 0]);
        order.push('hook pending');
        await gate.promise;
        order.push('hook finished');
      },
    }).then(
      value => { order.push('fulfilled'); return {value}; },
      error => { order.push('rejected'); return {error}; },
    );
    try {
      await turn();
      assert.deepEqual(order, ['attempt', 'hook pending']);
    } finally { gate.resolve(); }
    const outcome = await result;
    assert.equal(outcome.error, failure);
    assert.deepEqual(order, ['attempt', 'hook pending', 'hook finished', 'rejected']);
  });
  check('A14', 'p-retry-retry#retry, p-retry-hook#hook', async () => {
    const identity = {};
    const failure = new Error('failed attempt');
    const seen = [];
    const start = performance.now();
    const result = await retry(attempt => {
      if (attempt < 4) throw failure;
      return identity;
    }, {
      retries: 3, minTimeout: 12, factor: 2, maxTimeout: 27,
      onFailedAttempt({retryDelay}) { seen.push(retryDelay); },
    });
    assert.equal(result, identity);
    assert.deepEqual(seen, [12, 24, 27]);
    assert(performance.now() - start >= 48, 'retry attempts must wait through the selected delays');
  });
  check('A15', 'p-retry-signal#signal', async () => {
    const controller = new AbortController();
    const input = Promise.withResolvers();
    const started = Promise.withResolvers();
    const observed = retry(() => {
      started.resolve();
      return input.promise;
    }, {signal: controller.signal}).then(value => ({value}), reason => ({reason}));
    await started.promise;
    controller.abort('abort while input is pending');
    const pending = await Promise.race([observed, turn().then(() => 'pending')]);
    input.resolve('late success');
    return {beforeInputSettles: pending, final: await observed};
  }, 'The signal entry explicitly covers pre-aborted inputs. In-flight abort timing is diagnostic.');
}

if (!checks.length) throw new Error('No matching probe');
const results = [];
for (const {id, requirement, test, ambiguity} of checks) {
  try {
    const observation = await test();
    results.push({id, requirement, status: ambiguity ? 'ambiguous' : 'pass', observation, ambiguity});
  } catch (error) {
    results.push({id, requirement, status: 'fail', detail: error.message, ambiguity});
  }
}
console.log(JSON.stringify(results, null, 2));
