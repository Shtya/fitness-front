import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeSharedCard, notifyBoardChanged, onBoardChanged } from './whatsapp-board-sync.js';
import { PERSONAL_TABS, isSomeoneElsesAccount } from './wa-personal-tabs.js';

test('personal tabs are hidden only on an account owned by someone else', () => {
	assert.equal(isSomeoneElsesAccount({ ownerAdminId: 'me' }, 'me'), false);
	assert.equal(isSomeoneElsesAccount({ ownerAdminId: 'boss' }, 'me'), true);
	assert.equal(isSomeoneElsesAccount(null, 'me'), false);
	assert.deepEqual([...PERSONAL_TABS], ['outfit', 'habits']);
});

test('a board change reaches only the board of that account', () => {
	const heard = [];
	const off = onBoardChanged('a', () => heard.push('a'));
	const offB = onBoardChanged('b', () => heard.push('b'));
	notifyBoardChanged('a');
	off();
	notifyBoardChanged('a');
	offB();
	assert.deepEqual(heard, ['a']);
});

test('an open task takes the other person’s changes but keeps what is being typed', () => {
	const here = { id: '1', title: 'Call ', description: 'draft text', comments: [] };
	const saved = { id: '1', title: 'Call', description: 'old', comments: [{ id: 'c' }] };
	const next = mergeSharedCard(here, saved, { description: 'draft text' });
	assert.equal(next.title, 'Call ');
	assert.equal(next.description, 'draft text');
	assert.equal(next.comments.length, 1);
	assert.equal(mergeSharedCard(here, { ...saved, title: 'New title' }).title, 'New title');
	assert.equal(mergeSharedCard(here, { id: '2', title: 'Other' }).title, 'Other');
});
