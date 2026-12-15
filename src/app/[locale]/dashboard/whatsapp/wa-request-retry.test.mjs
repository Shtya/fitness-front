import assert from 'node:assert/strict';
import test from 'node:test';
import { isRetryableReadError, readWithRetry } from './wa-request-retry.js';
import { chatsToWarm } from './wa-warm-chats.js';

const failed = code => Object.assign(new Error(code), { code });
const never = () => new Promise(() => {});

test('a read that is never answered is sent again and the second answer wins', async () => {
	const signals = [];
	const repeats = [];
	const value = await readWithRetry(({ signal }, repeat) => {
		signals.push(signal);
		repeats.push(repeat);
		return signals.length === 1 ? never() : Promise.resolve('ok');
	}, { starts: [0, 10, 1000] });
	assert.equal(value, 'ok');
	// A different address, or Chrome queues it behind the silent one.
	assert.deepEqual(repeats, [undefined, 1]);
	assert.equal(signals[0].aborted, true);
});

test('a slow first answer still counts after the second read started', async () => {
	let calls = 0;
	const value = await readWithRetry(() => {
		calls += 1;
		return calls === 1 ? new Promise(resolve => setTimeout(() => resolve('slow'), 30)) : never();
	}, { starts: [0, 10] });
	assert.equal(value, 'slow');
});

test('a quick answer sends one read only', async () => {
	let calls = 0;
	await readWithRetry(async () => { calls += 1; }, { starts: [0, 5] });
	await new Promise(resolve => setTimeout(resolve, 15));
	assert.equal(calls, 1);
});

test('it gives up when every read failed', async () => {
	let calls = 0;
	await assert.rejects(
		readWithRetry(async () => { calls += 1; throw failed('ERR_NETWORK'); }, { starts: [0, 50, 100], pauseMs: 1 }),
		{ code: 'ERR_NETWORK' },
	);
	assert.equal(calls, 3);
});

test('a refusal or a missing chat is not repeated', async () => {
	for (const status of [401, 403, 404, 500]) {
		let calls = 0;
		await assert.rejects(readWithRetry(async () => { calls += 1; throw { response: { status } }; }, { pauseMs: 0 }));
		assert.equal(calls, 1);
	}
	assert.equal(isRetryableReadError(failed('ERR_NETWORK')), true);
	assert.equal(isRetryableReadError({ response: { status: 502 } }), true);
	assert.equal(isRetryableReadError(failed('ERR_CANCELED')), false);
});

test('leaving the chat cancels the read and nothing is sent again', async () => {
	const controller = new AbortController();
	let calls = 0;
	const read = readWithRetry(() => { calls += 1; return never(); }, { starts: [0, 10], signal: controller.signal });
	controller.abort();
	await assert.rejects(read, { code: 'ERR_CANCELED' });
	await new Promise(resolve => setTimeout(resolve, 20));
	assert.equal(calls, 1);
});

test('unread chats are warmed first, channels and archived chats never', () => {
	const rows = [
		{ id: 'a' },
		{ id: 'news', providerChatId: '1@newsletter', unreadCount: 9 },
		{ id: 'b', unreadCount: 2 },
		{ id: 'old', isArchived: true, unreadCount: 1 },
		{ id: 'c' },
		{ id: 'd' },
	];
	assert.deepEqual(chatsToWarm(rows, { max: 3 }), ['b', 'a', 'c']);
	assert.deepEqual(chatsToWarm(rows, { max: 3, isWarm: id => id === 'b' }), ['a', 'c']);
	assert.deepEqual(chatsToWarm(null), []);
});
