import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./users-lib.js', import.meta.url), 'utf8').replace(/^import .*$/m, 'const api = {};');
const lib = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('a team is split by coach, then the admin, then nobody, and loses no one', () => {
	const team = {
		coaches: [{ id: 'c1' }, { id: 'c2' }],
		clients: [{ id: 1, coach: { id: 'c1' } }, { id: 2, coach: { id: 'admin' } }, { id: 3, coach: null }, { id: 4, coach: { id: 'elsewhere' } }],
	};
	const { coaches, direct, loose } = lib.groupTeam(team, 'admin');
	assert.deepEqual(coaches.map(c => c.clients.map(x => x.id)), [[1], []]);
	assert.deepEqual(direct.map(x => x.id), [2]);
	assert.deepEqual(loose.map(x => x.id), [3, 4]);
});

test('a subscription ending today still has today', () => {
	const now = new Date(2026, 11, 28, 23, 30);
	assert.equal(lib.daysLeft('2026-12-28', now), 0);
	assert.equal(lib.daysLeft('2026-12-27', now), -1);
	assert.equal(lib.daysLeft(null, now), null);
});

test('admins sort by clients without changing the original order', () => {
	const admins = [{ id: 1, counts: { clients: 2 } }, { id: 2, counts: { clients: 9 } }, { id: 3 }];
	assert.deepEqual(lib.sortAdmins(admins, 'clients').map(a => a.id), [2, 1, 3]);
	assert.deepEqual(admins.map(a => a.id), [1, 2, 3]);
});

test('generated passwords are long, mixed and accepted', () => {
	for (let i = 0; i < 50; i += 1) {
		const password = lib.strongPassword();
		assert.equal(password.length, 14);
		assert.match(password, /[A-Z]/);
		assert.match(password, /[a-z]/);
		assert.match(password, /\d/);
		assert.ok(lib.goodPassword(password));
	}
	assert.ok(!lib.goodPassword(' abcdef'));
});
