import {setTimeout as sleep} from 'node:timers/promises';

const maxTimerDelay = 2_147_483_647;

export class AbortError extends Error {
	constructor(error) {
		super(typeof error === 'string' ? error : error.message);
		this.name = 'AbortError';
		this.originalError = typeof error === 'string' ? new Error(error) : error;
	}
}

async function waitForRetry(delay, signal) {
	// Node clamps a timeout above its limit to 1 ms, so split large delays.
	let remaining = delay;
	while (remaining > 0) {
		const duration = Math.min(remaining, maxTimerDelay);
		try {
			await sleep(duration, undefined, {signal});
		} catch (error) {
			signal?.throwIfAborted();
			throw error;
		}

		remaining -= duration;
	}
}

export default async function pRetry(input, options = {}) {
	const {
		retries: configuredRetries,
		minTimeout = 1000,
		factor = 2,
		maxTimeout = Infinity,
		onFailedAttempt = () => {},
		shouldRetry = () => true,
		signal,
	} = options;
	const retries = configuredRetries ?? 10;
	if (retries !== Infinity && (!Number.isInteger(retries) || retries < 0)) {
		throw new TypeError('retries must be a nonnegative integer or Infinity');
	}

	for (let retriesConsumed = 0; ; retriesConsumed++) {
		signal?.throwIfAborted();
		const attemptNumber = retriesConsumed + 1;

		let result;
		try {
			result = await input(attemptNumber);
		} catch (error) {
			signal?.throwIfAborted();
			if (error instanceof AbortError) {
				throw error.originalError;
			}

			const retriesLeft = retries - retriesConsumed;
			const canRetry = retriesLeft > 0 && !(error instanceof TypeError);
			// A zero base stays zero even when the exponential term overflows.
			const retryDelay = canRetry && minTimeout !== 0
				? Math.min(maxTimeout, Math.round(minTimeout * factor ** retriesConsumed))
				: 0;
			const context = {error, attemptNumber, retriesLeft, retriesConsumed, retryDelay};

			await onFailedAttempt(context);
			signal?.throwIfAborted();
			const retry = canRetry && await shouldRetry(context);
			signal?.throwIfAborted();
			if (!retry) {
				throw error;
			}

			if (retryDelay > 0) {
				await waitForRetry(retryDelay, signal);
			}

			continue;
		}

		signal?.throwIfAborted();
		return result;
	}
}

export function makeRetriable(fn, options) {
	return function (...args) {
		return pRetry(() => Reflect.apply(fn, this, args), options);
	};
}
