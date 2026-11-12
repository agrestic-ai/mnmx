import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate} from 'node:timers/promises';
import pRetry, {AbortError, makeRetriable} from 'p-retry';

function checkIdentity(expected) {
	return actual => {
		assert.strictEqual(actual, expected);
		return true;
	};
}

test('returns the first fulfilled result unchanged with an initial attempt of one', async () => {
	const result = {};
	const attempts = [];
	const pending = pRetry(async attempt => {
		attempts.push(attempt);
		return result;
	});

	assert.ok(pending instanceof Promise);
	assert.strictEqual(await pending, result);
	assert.deepEqual(attempts, [1]);
});

test('recovers from consecutive synchronous and asynchronous failures', async () => {
	const attempts = [];
	const result = await pRetry(attempt => {
		attempts.push(attempt);
		if (attempt === 1) {
			throw new Error('first');
		}

		if (attempt === 2) {
			return Promise.reject(new Error('second'));
		}

		return 'done';
	}, {retries: 2, minTimeout: 0});

	assert.equal(result, 'done');
	assert.deepEqual(attempts, [1, 2, 3]);
});

test('exhausts the budget and reports every failure with the original errors', async () => {
	const failures = [new Error('one'), new Error('two'), new Error('three')];
	const attempts = [];
	const contexts = [];
	const policyAttempts = [];
	await assert.rejects(
		pRetry(attempt => {
			attempts.push(attempt);
			throw failures[attempt - 1];
		}, {
			retries: 2,
			minTimeout: 0,
			onFailedAttempt: context => contexts.push(context),
			shouldRetry: ({attemptNumber}) => {
				policyAttempts.push(attemptNumber);
				return true;
			},
		}),
		checkIdentity(failures.at(-1)),
	);

	assert.deepEqual(attempts, [1, 2, 3]);
	assert.deepEqual(policyAttempts, [1, 2]);
	assert.deepEqual(contexts, failures.map((error, index) => ({
		error,
		attemptNumber: index + 1,
		retriesConsumed: index,
		retriesLeft: 2 - index,
		retryDelay: 0,
	})));
	contexts.forEach((context, index) => assert.strictEqual(context.error, failures[index]));
});

test('zero retries reports its only failure and never calls the policy', async () => {
	const error = new Error('failed');
	const attempts = [];
	const contexts = [];
	await assert.rejects(pRetry(attempt => {
		attempts.push(attempt);
		throw error;
	}, {
		retries: 0,
		onFailedAttempt: context => contexts.push(context),
		shouldRetry: () => assert.fail('the policy cannot allow a retry'),
	}), checkIdentity(error));

	assert.deepEqual(attempts, [1]);
	assert.deepEqual(contexts, [{
		error, attemptNumber: 1, retriesLeft: 0, retriesConsumed: 0, retryDelay: 0,
	}]);
	assert.strictEqual(contexts[0].error, error);
});

test('keeps zero-delay infinite retries at zero past exponential overflow', async () => {
	const error = new Error('transient');
	let failures = 0;
	await pRetry(attempt => {
		if (attempt <= 1_050) {
			throw error;
		}

		assert.equal(attempt, 1_051);
	}, {
		retries: Infinity,
		minTimeout: 0,
		onFailedAttempt(context) {
			failures++;
			assert.equal(context.attemptNumber, failures);
			assert.equal(context.retriesConsumed, failures - 1);
			assert.equal(context.retriesLeft, Infinity);
			assert.equal(context.retryDelay, 0);
		},
	});

	assert.equal(failures, 1_050);
});

test('unwraps AbortError by identity and supports creating it from a message', async () => {
	const originalError = new Error('original');
	for (const wrapper of [new AbortError(originalError), new AbortError('message')]) {
		assert.ok(wrapper instanceof Error);
		assert.equal(wrapper.name, 'AbortError');
		assert.equal(wrapper.message, wrapper.originalError.message);

		const attempts = [];
		await assert.rejects(pRetry(attempt => {
			attempts.push(attempt);
			throw wrapper;
		}, {
			minTimeout: 0,
			onFailedAttempt: () => assert.fail('explicit abort bypasses failure callbacks'),
		}), checkIdentity(wrapper.originalError));
		assert.deepEqual(attempts, [1]);
	}

	assert.strictEqual(new AbortError(originalError).originalError, originalError);
	const stringWrapper = new AbortError('message');
	assert.ok(stringWrapper.originalError instanceof Error);
	assert.equal(stringWrapper.originalError.message, 'message');
});

test('waits for the failure hook and async policy before another attempt', async () => {
	const hook = Promise.withResolvers();
	const policy = Promise.withResolvers();
	const error = new Error('transient');
	const attempts = [];
	const contexts = [];
	const result = pRetry(attempt => {
		attempts.push(attempt);
		if (attempt === 1) {
			throw error;
		}

		return 'done';
	}, {
		retries: 3,
		minTimeout: 0,
		async onFailedAttempt(context) {
			contexts.push(context);
			await hook.promise;
		},
		async shouldRetry(context) {
			contexts.push(context);
			return policy.promise;
		},
	});

	await setImmediate();
	assert.deepEqual(attempts, [1]);
	assert.equal(contexts.length, 1);
	assert.strictEqual(contexts[0].error, error);

	hook.resolve();
	await setImmediate();
	assert.deepEqual(attempts, [1]);
	assert.equal(contexts.length, 2);
	assert.deepEqual(contexts[1], contexts[0]);

	policy.resolve(true);
	assert.equal(await result, 'done');
	assert.deepEqual(attempts, [1, 2]);
});

test('retains the original error when the policy vetoes a retry', async () => {
	const error = new Error('policy stop');
	const attempts = [];
	let policyCalls = 0;
	await assert.rejects(pRetry(attempt => {
		attempts.push(attempt);
		throw error;
	}, {
		retries: 3,
		shouldRetry: async context => {
			policyCalls++;
			assert.strictEqual(context.error, error);
			assert.equal(context.retryDelay, 1000);
			return false;
		},
	}), checkIdentity(error));

	assert.deepEqual(attempts, [1]);
	assert.equal(policyCalls, 1);
});

test('reports and awaits a terminal TypeError with zero retry delay', async () => {
	const error = new TypeError('invalid argument');
	const hook = Promise.withResolvers();
	const attempts = [];
	const contexts = [];
	let settled = false;
	const pending = pRetry(attempt => {
		attempts.push(attempt);
		throw error;
	}, {
		retries: 3,
		minTimeout: 1,
		async onFailedAttempt(context) {
			contexts.push(context);
			await hook.promise;
		},
		shouldRetry: () => assert.fail('ordinary TypeErrors bypass the policy'),
	});
	const rejection = assert.rejects(pending, checkIdentity(error)).then(() => {
		settled = true;
	});

	await setImmediate();
	assert.equal(settled, false);
	assert.deepEqual(attempts, [1]);
	assert.deepEqual(contexts, [{
		error, attemptNumber: 1, retriesLeft: 3, retriesConsumed: 0, retryDelay: 0,
	}]);
	assert.strictEqual(contexts[0].error, error);

	hook.resolve();
	await rejection;
	assert.deepEqual(attempts, [1]);
});

test('rejects an already aborted signal with its reason without running input', async () => {
	const reason = {detail: 'already stopped'};
	const signal = AbortSignal.abort(reason);
	await assert.rejects(
		pRetry(() => assert.fail('input must not run'), {signal}),
		checkIdentity(reason),
	);
});

test('a signal can interrupt backoff and rejects with its original reason', {timeout: 2000}, async () => {
	const controller = new AbortController();
	const attempts = [];
	const reason = new Error('cancelled during backoff');
	const pending = pRetry(attempt => {
		attempts.push(attempt);
		throw new Error('retryable failure');
	}, {signal: controller.signal, minTimeout: 5_000});
	const rejection = assert.rejects(pending, checkIdentity(reason));

	await setImmediate();
	controller.abort(reason);
	await rejection;
	assert.deepEqual(attempts, [1]);
});

test('rejects invalid retry counts before input runs', async () => {
	for (const retries of [NaN, -1, -Infinity, 0.1, 1.5, '2', false, 1n, {}, [], Symbol('count')]) {
		await assert.rejects(
			pRetry(() => assert.fail('input must not run'), {retries}),
			TypeError,
		);
	}
});

test('omitted, undefined and null retries each allow ten additional calls', async () => {
	const error = new Error('no success');
	for (const options of [{}, {retries: undefined}, {retries: null}]) {
		const attempts = [];
		await assert.rejects(pRetry(attempt => {
			attempts.push(attempt);
			throw error;
		}, {...options, minTimeout: 0}), checkIdentity(error));

		assert.deepEqual(attempts, Array.from({length: 11}, (_, index) => index + 1));
	}
});

test('defaults to a backoff factor of two', async () => {
	const error = new Error('retryable failure');
	const delays = [];
	await assert.rejects(pRetry(() => {
		throw error;
	}, {
		minTimeout: 1,
		onFailedAttempt: ({retryDelay}) => delays.push(retryDelay),
		shouldRetry: ({attemptNumber}) => attemptNumber === 1,
	}), checkIdentity(error));

	assert.deepEqual(delays, [1, 2]);
});

test('backoff applies the factor and cap and delays input between attempts', {timeout: 3000}, async () => {
	const starts = [];
	const delays = [];
	const result = await pRetry(attempt => {
		starts.push(performance.now());
		if (attempt < 4) {
			throw new Error('transient');
		}

		return 'ok';
	}, {
		retries: 3,
		minTimeout: 20,
		factor: 3,
		maxTimeout: 80,
		onFailedAttempt: ({retryDelay}) => delays.push(retryDelay),
	});

	assert.equal(result, 'ok');
	assert.deepEqual(delays, [20, 60, 80]);
	for (const [index, delay] of delays.entries()) {
		assert.ok(starts[index + 1] - starts[index] >= delay / 2);
	}
});

test('wrapper forwards the exact receiver and arguments on every attempt', async () => {
	const argument = {value: 3};
	const calls = [];
	const wrapped = makeRetriable(function (...args) {
		calls.push({receiver: this, args});
		if (calls.length === 1) {
			throw new Error('retry once');
		}

		return this.base + args[0].value + args[1];
	}, {retries: 1, minTimeout: 0});
	const receiver = {base: 4, wrapped};

	assert.equal(await receiver.wrapped(argument, 5), 12);
	assert.equal(calls.length, 2);
	for (const {receiver: actualReceiver, args} of calls) {
		assert.strictEqual(actualReceiver, receiver);
		assert.equal(args.length, 2);
		assert.strictEqual(args[0], argument);
		assert.strictEqual(args[1], 5);
	}
});
