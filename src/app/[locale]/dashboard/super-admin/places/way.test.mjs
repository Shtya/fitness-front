import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const load = async (name, swap = []) => {
	let code = readFileSync(new URL(name, import.meta.url), 'utf8');
	for (const [a, b] of swap) code = code.replace(a, b);
	return `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
};
const lib = await load('./places-lib.js');
const fromLib = ["from './places-lib'", `from '${lib}'`];
const way = await import(await load('./way.js', [fromLib]));
const metro = await import(await load('./metro.js', [fromLib, ["import DATA from './metro-data.json';", `const DATA = ${readFileSync(new URL('./metro-data.json', import.meta.url), 'utf8')};`]]));
const id = name => Object.values(metro.STATIONS).find(s => s.ar === name).id;
const names = ids => ids.map(i => metro.STATIONS[i].ar);

// North 1 km, then a right turn, then east about 1 km.
const step = (type, modifier, coordinates, name = '') => ({ name, geometry: { coordinates }, maneuver: { type, modifier, location: coordinates[0] } });
const route = way.buildRoute({ duration: 300, legs: [{ steps: [
	step('depart', undefined, [[31, 30], [31, 30.0045]]),
	step('new name', 'straight', [[31, 30.0045], [31, 30.009]]),
	step('turn', 'right', [[31, 30.009], [31.0104, 30.009]], 'شارع التجربة'),
	step('arrive', undefined, [[31.0104, 30.009], [31.0104, 30.009]]),
] }] });

test('a route keeps only the turns that ask something of him', () => {
	assert.deepEqual(route.steps.map(s => s.turn), ['depart', 'right', 'arrive']);
	assert.ok(Math.abs(route.steps[1].at - 1001) < 5);
	assert.ok(Math.abs(route.meters - 2003) < 10);
});
test('progress, the next turn and the heading', () => {
	const { at, off } = way.progressOn(route, { lat: 30.0045, lng: 31.0002 });
	assert.ok(Math.abs(at - 500) < 5 && Math.abs(off - 19) < 3);
	const next = way.nextTurn(route, at);
	assert.equal(next.step.turn, 'right');
	assert.ok(Math.abs(next.meters - 500) < 6);
	assert.equal(next.after.turn, 'arrive');
	assert.ok(Math.abs(way.headingAt(route, 500)) < 1);
	assert.ok(Math.abs(way.headingAt(route, 1500) - 90) < 1);
	assert.equal(way.nextTurn(route, 1500).step.turn, 'arrive');
	assert.ok(way.progressOn(route, { lat: 30.0045, lng: 31.005 }).off > 400);
	assert.ok(Math.abs(way.restOf(route, 1500)[0].lng - 31.0052) < 0.0003);
});
test('a road driven twice keeps to the pass he is on', () => {
	const back = way.buildRoute({ duration: 60, legs: [{ steps: [step('depart', undefined, [[31, 30], [31, 30.009]]), step('continue', 'uturn', [[31, 30.009], [31, 30]])] }] });
	assert.ok(way.progressOn(back, { lat: 30.0018, lng: 31 }, 150).at < 300);
	assert.ok(way.progressOn(back, { lat: 30.0018, lng: 31 }, 1700).at > 1700);
	assert.equal(back.steps[1].turn, 'uturn');
});
test('metro: one line, a change, and the two ends of line 3', () => {
	const one = metro.metroTrip(id('المرج'), id('المعادي'));
	assert.equal(one.rides.length, 1);
	assert.deepEqual(names(one.rides[0].ends), ['حلوان']);
	const change = metro.metroTrip(id('المرج'), id('الدقي'));
	assert.equal(change.rides.length, 2);
	assert.ok(['السادات', 'الشهداء'].includes(names([change.rides[0].to])[0]));
	assert.deepEqual(names(metro.metroTrip(id('هليوبوليس'), id('العتبة')).rides[0].ends), ['محور روض الفرج', 'جامعة القاهرة']);
	const branch = metro.metroTrip(id('إمبابة'), id('التوفيقية'));
	assert.deepEqual([branch.rides.length, names([branch.rides[0].to])[0]], [2, 'الكيت كات']);
	assert.equal(metro.metroTrip(id('المرج'), id('المرج')), null);
	for (const a of Object.keys(metro.STATIONS)) assert.ok(a === id('حلوان') || metro.metroTrip(id('حلوان'), a), a);
});
test('metro between two points, and none when it is far away', () => {
	const trip = metro.metroBetween({ lat: 30.152, lng: 31.336 }, { lat: 30.0459, lng: 31.2243 });
	assert.ok(['المرج', 'المرج الجديدة'].includes(names([trip.access.id])[0]));
	assert.equal(trip.access.how, 'walk');
	assert.ok(trip.minutes > 30 && trip.minutes < 80);
	assert.equal(metro.metroBetween({ lat: 31.12, lng: 33.75 }, { lat: 30.05, lng: 31.23 }), null);
});
