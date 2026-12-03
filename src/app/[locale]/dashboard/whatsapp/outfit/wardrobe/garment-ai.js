'use client';

/**
 * The page side of clip-worker.js: one worker for the whole tab, photos answered in order.
 * classifyOnDevice(blob) → { category, subcategory, confidence } or null (model unavailable:
 * offline, no WebAssembly…; the caller then uses the photo outline rules instead).
 */
let worker = null;
let seq = 0;
let broken = false;
const pending = new Map();
const progressListeners = new Set();

function getWorker() {
	if (broken || typeof window === 'undefined' || typeof Worker === 'undefined') return null;
	if (worker) return worker;
	try {
		worker = new Worker(new URL('./clip-worker.js', import.meta.url), { type: 'module' });
	} catch {
		broken = true;
		return null;
	}
	worker.onmessage = event => {
		const data = event.data || {};
		if (typeof data.progress === 'number') {
			for (const listener of progressListeners) listener(data.progress);
			return;
		}
		const job = pending.get(data.id);
		if (!job) return;
		pending.delete(data.id);
		window.clearTimeout(job.timer);
		job.resolve(data.result || (data.ready ? true : null));
	};
	worker.onerror = () => {
		// the worker could not start (old browser): stop trying for this visit
		broken = true;
		for (const job of pending.values()) job.resolve(null);
		pending.clear();
		worker?.terminate();
		worker = null;
	};
	return worker;
}

function ask(message, timeoutMs) {
	const w = getWorker();
	if (!w) return Promise.resolve(null);
	const id = ++seq;
	return new Promise(resolve => {
		const timer = window.setTimeout(() => {
			pending.delete(id);
			resolve(null);
		}, timeoutMs);
		pending.set(id, { resolve, timer });
		w.postMessage({ id, ...message });
	});
}

/** Garment type from a photo blob, on this device. First call downloads the model (~83 MB once). */
export function classifyOnDevice(blob) {
	if (!blob) return Promise.resolve(null);
	return ask({ blob }, 5 * 60_000);
}

/** Model download progress (0–1) while it loads. Returns an unsubscribe function. */
export function onModelProgress(listener) {
	progressListeners.add(listener);
	return () => progressListeners.delete(listener);
}
