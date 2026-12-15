/**
 * Reads that must not hang.
 *
 * A phone that wakes up, or moves between Wi-Fi and mobile data, can keep a dead connection:
 * the request is sent and never answered. The API client waits 120 s before giving up, so a
 * chat stayed on "Loading…" for up to two minutes. When a read is not answered in a few
 * seconds the same read is sent again beside it, and the first answer wins. The slow one is
 * not dropped, so a weak connection loses nothing.
 * The repeat needs its own address: Chrome holds a request for the same URL until the first one
 * ends (up to 20 s), so an identical repeat waited behind the dead one. `repeat` is sent as `_r`.
 * Only for GETs: repeating a send could send a message twice.
 */
export const READ_STARTS_MS = [0, 4_000, 12_000];
export const READ_LIMIT_MS = 45_000;

const RETRY_STATUS = new Set([502, 503, 504]);

export function isRetryableReadError(error) {
	if (!error) return false;
	if (error.code === 'ERR_CANCELED' || error.name === 'CanceledError' || error.name === 'AbortError') {
		return false;
	}
	if (error.response) return RETRY_STATUS.has(error.response.status);
	return ['ECONNABORTED', 'ETIMEDOUT', 'ERR_NETWORK'].includes(error.code);
}

/**
 * @param {(request: { signal: AbortSignal, timeout: number }, repeat?: number) => Promise<any>} run
 *   one attempt; `repeat` is undefined for the first
 */
export function readWithRetry(
	run,
	{ starts = READ_STARTS_MS, limitMs = READ_LIMIT_MS, pauseMs = 700, signal = null } = {},
) {
	return new Promise((resolve, reject) => {
		const controllers = [];
		let timer = null;
		let started = 0;
		let running = 0;
		let finished = false;
		const finish = (settle, value) => {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			signal?.removeEventListener('abort', cancel);
			settle(value);
			// The answer is in: stop the copies still waiting.
			controllers.forEach(controller => controller.abort());
		};
		const cancel = () =>
			finish(reject, Object.assign(new Error('canceled'), { name: 'CanceledError', code: 'ERR_CANCELED' }));
		const startAfter = delay => {
			clearTimeout(timer);
			timer = setTimeout(start, delay);
		};
		const start = () => {
			const attempt = started;
			started += 1;
			running += 1;
			if (started < starts.length) startAfter(starts[started] - starts[attempt]);
			const controller = new AbortController();
			controllers.push(controller);
			Promise.resolve()
				.then(() => run({ signal: controller.signal, timeout: limitMs }, attempt || undefined))
				.then(
					value => finish(resolve, value),
					error => {
						running -= 1;
						if (finished) return;
						if (!isRetryableReadError(error)) finish(reject, error);
						else if (started < starts.length) startAfter(pauseMs * started);
						else if (!running) finish(reject, error);
					},
				);
		};
		if (signal?.aborted) {
			cancel();
			return;
		}
		signal?.addEventListener('abort', cancel);
		start();
	});
}
