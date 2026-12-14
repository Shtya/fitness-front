import assert from 'node:assert/strict';
import test from 'node:test';
import { dropOrder } from './wa-board-drop.js';

const ids = rows => rows && rows.map(row => row.id);
const col = (...names) => names.map(id => ({ id }));

test('reordering inside a column follows the order shown on screen', () => {
	assert.deepEqual(ids(dropOrder(col('a', 'b', 'c', 'd'), 'a', 'c', false)), ['b', 'c', 'a', 'd']);
	assert.deepEqual(ids(dropOrder(col('a', 'b', 'c', 'd'), 'd', 'a', false)), ['d', 'a', 'b', 'c']);
});

test('a drop that changes nothing saves nothing', () => {
	assert.equal(dropOrder(col('a', 'b'), 'a', 'a', false), null);
	assert.equal(dropOrder(col('a', 'b'), 'a', null, false), null);
	assert.equal(dropOrder(col('a', 'b'), 'x', 'a', false), null);
});

test('a card from another column is saved even when dropped on its own placeholder', () => {
	// onDragOver already put it in the new column; the pointer ends over the card itself.
	assert.deepEqual(ids(dropOrder(col('a', 'moved', 'b'), 'moved', 'moved', true)), ['a', 'moved', 'b']);
	assert.deepEqual(ids(dropOrder(col('a', 'moved'), 'moved', null, true)), ['a', 'moved']);
	assert.deepEqual(ids(dropOrder(col('moved', 'a', 'b'), 'moved', 'b', true)), ['a', 'moved', 'b']);
	assert.deepEqual(ids(dropOrder(col('moved', 'a', 'b'), 'moved', 'a', true, true)), ['a', 'moved', 'b']);
	assert.deepEqual(ids(dropOrder(col('a', 'b', 'moved'), 'moved', 'b', true, true)), ['a', 'b', 'moved']);
});
