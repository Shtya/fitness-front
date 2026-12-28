import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./places-lib.js', import.meta.url), 'utf8');
const lib = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const t = { m: 'm', km: 'km', h: 'h', min: 'min' };

test('distance between two known landmarks', () => {
	const meters = lib.metersBetween({ lat: 30.0459, lng: 31.2243 }, { lat: 30.0444, lng: 31.2357 });
	assert.ok(meters > 1080 && meters < 1130, String(meters));
	assert.equal(lib.metersBetween({ lat: 1, lng: 1 }, { lat: 1, lng: 1 }), 0);
});

test('distances read naturally', () => {
	assert.deepEqual([0, 347, 999, 2349, 45600].map(m => lib.distanceText(m, t)), ['10 m', '350 m', '1 km', '2.3 km', '46 km']);
});

test('a point is read from coordinates and Google Maps links, never from a name', () => {
	const point = { lat: 30.0444, lng: 31.2357 };
	for (const text of ['30.0444, 31.2357', '٣٠٫٠٤٤٤، ٣١٫٢٣٥٧', 'https://www.google.com/maps/@30.0444,31.2357,17z', 'https://maps.google.com/?q=30.0444,31.2357', 'https://www.google.com/maps/place/X/@29,30,17z/data=!3d30.0444!4d31.2357']) {
		assert.deepEqual(lib.parsePoint(text), point, text);
	}
	for (const text of ['', 'مول العرب', 'شارع 9', '95, 31', 'https://maps.app.goo.gl/abc']) assert.equal(lib.parsePoint(text), null, text);
});

test('the trip is ordered and moving a stop stays inside it', () => {
	assert.deepEqual(lib.tripOf([{ id: 1, tripOrder: 2 }, { id: 2, tripOrder: null }, { id: 3, tripOrder: 0 }]).map(p => p.id), [3, 1]);
	assert.deepEqual(lib.moved(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
	assert.deepEqual(lib.moved(['a', 'b'], 'a', -1), ['a', 'b']);
});

test('a weak fix gets more room to arrive, but not without limit', () => {
	assert.equal(lib.hasArrived(80, 10), false);
	assert.equal(lib.hasArrived(80, 90), true);
	assert.equal(lib.hasArrived(500, 2000), false);
});

test('every common way of writing a location is understood', () => {
	const near = (text, lat = 30.0444, lng = 31.2357) => {
		const point = lib.parsePoint(text);
		assert.ok(point && Math.abs(point.lat - lat) < 0.0002 && Math.abs(point.lng - lng) < 0.0002, `${text} -> ${JSON.stringify(point)}`);
	};
	for (const text of [
		'(30.0444, 31.2357)', '30.0444 31.2357', '30.0444;31.2357', 'Lat: 30.0444, Long: 31.2357', 'Longitude 31.2357 Latitude 30.0444', 'خط عرض 30.0444 خط طول 31.2357',
		'30.0444° N, 31.2357° E', 'موقف السلام 30.0444, 31.2357', "30°02'39.8\"N 31°14'08.5\"E", '{"lat":30.0444,"lng":31.2357}', 'geo:30.0444,31.2357?z=15', 'geo:0,0?q=30.0444,31.2357(Marg)',
		'https://www.google.com/maps/search/30.0444,+31.2357?entry=tts', 'https://www.google.com/maps/dir/30.1,31.4/30.0444,31.2357/@30.05,31.3,12z', 'https://www.google.com/maps/search/?api=1&query=30.0444%2C31.2357',
		'https://maps.apple.com/?ll=30.0444,31.2357&q=Marg', 'https://maps.apple.com/place?coordinate=30.0444,31.2357&name=X', 'https://waze.com/ul?ll=30.0444%2C31.2357&navigate=yes',
		'https://www.openstreetmap.org/?mlat=30.0444&mlon=31.2357#map=16/30.1/31.3', 'https://www.openstreetmap.org/#map=16/30.0444/31.2357', 'https://maps.google.com/maps?q=loc:30.0444,31.2357',
	]) near(text);
	near('https://maps.google.com/?q=30.0616602,30.9370159&entry=gps&lucs=,94231188,100821559', 30.06166, 30.937016);
	near('33.86 S 151.2 E', -33.86, 151.2);
	for (const text of ['موقف المرج', '01041406471', 'https://www.google.com/maps/place/Cairo+Tower', '6 October 2026']) assert.equal(lib.parsePoint(text), null, text);
});

test('a link is found inside a message, with the name written above it', () => {
	const message = 'موقف السلام\nhttps://maps.app.goo.gl/6S5nGg9MQx2EWHEu8?g_st=iw';
	assert.equal(lib.linkIn(message), 'https://maps.app.goo.gl/6S5nGg9MQx2EWHEu8?g_st=iw');
	assert.equal(lib.nameIn(message), 'موقف السلام');
	assert.equal(lib.linkIn('maps.app.goo.gl/abc'), 'https://maps.app.goo.gl/abc');
	assert.equal(lib.linkIn('https://example.com/maps'), '');
	assert.equal(lib.nameIn('', ['https://www.google.com/maps/place/Cairo+Tower/@30.04,31.22,17z']), 'Cairo Tower');
	assert.equal(lib.nameIn('30.0444, 31.2357'), '');
});

test('plus codes, whole and short', () => {
	const full = lib.plusCodePoint('8FVC9G8F+6X', { lat: 0, lng: 0 });
	assert.ok(Math.abs(full.lat - 47.36559) < 0.0001 && Math.abs(full.lng - 8.524997) < 0.0001, JSON.stringify(full));
	const short = lib.plusCodePoint('9G8F+6X', { lat: 47.4, lng: 8.6 });
	assert.ok(lib.metersBetween(full, short) < 1);
	assert.deepEqual(lib.plusCodeIn('9G8F+6X زيورخ'), { code: '9G8F+6X', area: 'زيورخ' });
	assert.equal(lib.plusCodeIn('جيم المعادي'), null);
});

test('a trip is measured leg by leg, with a readable time', () => {
	const a = { lat: 30, lng: 31 };
	const b = { lat: 30.01, lng: 31 };
	const trip = lib.straightThrough([a, b, a]);
	assert.equal(trip.legs.length, 2);
	assert.ok(Math.abs(trip.meters - 2 * lib.metersBetween(a, b)) < 0.01);
	assert.deepEqual([5, 60, 95].map(m => lib.durationText(m, t)), ['5 min', '1 h', '1 h 35 min']);
});

test('labels move along their line instead of covering each other or a pin', () => {
	const home = { x: 900, y: 100 };
	const spots = lib.labelSpots([{ a: home, b: { x: 100, y: 400 } }, { a: home, b: { x: 104, y: 440 } }, { a: home, b: { x: 20, y: 460 } }], [{ x: 500, y: 250, hx: 40, hy: 32 }]);
	for (let i = 0; i < spots.length; i += 1) for (let j = 0; j < i; j += 1) assert.ok(Math.abs(spots[i].x - spots[j].x) >= 192 || Math.abs(spots[i].y - spots[j].y) >= 50, JSON.stringify(spots));
	assert.ok(Math.abs(spots[0].x - 500) >= 136 || Math.abs(spots[0].y - 250) >= 57);
});
