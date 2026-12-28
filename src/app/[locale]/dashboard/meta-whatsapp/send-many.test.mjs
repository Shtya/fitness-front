import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildPriceReply } from './price-reply.js';
import { sendToChats, sortByWindowLeft } from './send-many.js';

test('sorts by time left and keeps closed chats last', () => {
	const chats = [0, 5, 1, 0, 9].map((left, i) => ({ id: i, lastInboundAt: left }));
	const ids = order => sortByWindowLeft(chats, order, x => x).map(c => c.id);
	assert.deepEqual(ids('least'), [2, 1, 4, 0, 3]);
	assert.deepEqual(ids('most'), [4, 1, 2, 0, 3]);
	assert.deepEqual(ids(''), [0, 1, 2, 3, 4]);
});

test('a retry continues after the last part that was sent', async () => {
	const sent = [];
	const done = new Map();
	const states = {};
	let broken = true;
	const run = () =>
		sendToChats({
			chatIds: ['a', 'b'],
			parts: [1, 2],
			done,
			onState: (id, s) => (states[id] = s.state),
			send: async (id, part) => {
				if (broken && id === 'b' && part === 2) throw new Error('no');
				sent.push(`${id}${part}`);
			},
		});
	await run();
	assert.deepEqual(states, { a: 'sent', b: 'failed' });
	broken = false;
	await run();
	assert.deepEqual(sent.sort(), ['a1', 'a2', 'b1', 'b2']);
	assert.equal(states.b, 'sent');
});

test('the prices message is complete and fits in one WhatsApp message', () => {
	for (const locale of ['ar', 'en']) {
		const file = new URL(`../../../../../messages/${locale}.json`, import.meta.url);
		const text = buildPriceReply(JSON.parse(readFileSync(file, 'utf8')).home.page.price, locale);
		assert.ok(text.length < 4000, String(text.length));
		assert.doesNotMatch(text, /undefined|NaN|\{\w+\}/);
		for (const part of ['*500*', '~2,800~', '*18,670*', `/${locale}#pricing-section`]) assert.ok(text.includes(part), part);
	}
});
