import test from 'node:test';
import assert from 'node:assert/strict';
import { heardAt, recordAyahHeard } from './pages-heard.js';

const keys = ['2:6', '2:7', '2:8'];

test('a page is heard only once every ayah on it has played', () => {
	let { log, done } = recordAyahHeard({}, 3, keys, '2:6', 100);
	assert.equal(done, false);
	assert.equal(heardAt(log, 3), 0);
	({ log, done } = recordAyahHeard(log, 3, keys, '2:8', 200));
	assert.equal(done, false);
	({ log, done } = recordAyahHeard(log, 3, keys, '2:7', 300));
	assert.equal(done, true);
	assert.equal(heardAt(log, 3), 300);
	assert.deepEqual(log[3], { at: 300 });
});

test('repeats, other ayat and a page already heard change nothing', () => {
	let { log } = recordAyahHeard({}, 3, keys, '2:6', 100);
	const same = recordAyahHeard(log, 3, keys, '2:6', 150);
	assert.equal(same.log, log);
	assert.equal(recordAyahHeard(log, 3, keys, '2:9', 150).log, log);
	const full = { 3: { at: 50 } };
	const again = recordAyahHeard(full, 3, keys, '2:6', 999);
	assert.equal(again.done, false);
	assert.equal(heardAt(again.log, 3), 50);
});
