import assert from 'node:assert/strict';
import test from 'node:test';
import { amountWithUnit, dateOfDay, eatenAtFor, isTicked, itemTickKey, itemTicksOf, todayIn, unitOf, weekOf } from './nutrition-day.mjs';

test('the day is counted in the person\'s timezone: 00:30 in Cairo is already tomorrow', () => {
	const at = new Date('2026-12-15T22:30:00Z');
	assert.equal(todayIn('Africa/Cairo', at), '2026-12-16');
	assert.equal(todayIn(undefined, at), '2026-12-16');
	assert.equal(todayIn('Bad/Zone', at), '2026-12-16');
	assert.equal(todayIn('UTC', at), '2026-12-15');
});

test('a day of the week is its date in the current Saturday-first week', () => {
	assert.deepEqual(weekOf('2026-12-16'), ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
	assert.equal(dateOfDay('monday', '2026-12-16'), '2026-12-14');
	assert.equal(dateOfDay('saturday', '2026-12-12'), '2026-12-12');
});

test('a tick on another day carries that day, not today', () => {
	const now = new Date('2026-12-16T10:00:00Z');
	assert.equal(eatenAtFor('2026-12-14', now), '2026-12-14T12:00:00.000Z');
	assert.equal(eatenAtFor('2026-12-16', now), now.toISOString());
});

test('every unit has its own label: ml is never grams', () => {
	const label = u => ({ g: 'جم', mg: 'مجم', ml: 'مل', count: 'قطعة' })[u];
	assert.equal(amountWithUnit(250, 'ml', label), '250 مل');
	assert.equal(amountWithUnit(2, 'pcs', label), '2 قطعة');
	assert.equal(amountWithUnit(5, 'mg', label), '5 مجم');
	assert.equal(amountWithUnit(null, 'g', label), null);
	assert.equal(unitOf('ml'), 'ml');
});

test('two foods with the same name in a meal are ticked apart', () => {
	const a = { id: 'egg-1', name: 'Egg' }, b = { id: 'egg-2', name: 'Egg' };
	const map = { [itemTickKey('monday', 0, a)]: true };
	assert.equal(isTicked(map, 'monday', 0, a), true);
	assert.equal(isTicked(map, 'monday', 0, b), false);
	const fromLogs = itemTicksOf([{ day: 'monday', mealIndex: 0, items: [{ name: 'Egg', itemId: 'egg-2', taken: true }, { name: 'Egg', itemId: 'egg-1', taken: false }] }], new Set(['egg-1', 'egg-2']));
	assert.equal(isTicked(fromLogs, 'monday', 0, a), false);
	assert.equal(isTicked(fromLogs, 'monday', 0, b), true);
});

test('logs from before ids still show their ticks by name', () => {
	const map = itemTicksOf([{ day: 'monday', mealIndex: 1, items: [{ name: 'Rice', taken: true }] }]);
	assert.equal(isTicked(map, 'monday', 1, { id: 'x', name: 'rice ' }), true);
});
