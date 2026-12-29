import DATA from './metro-data.json';
import { metersBetween } from './places-lib';

/* Cairo's metro and monorail, taken from OpenStreetMap. Times are averages: no timetable is published. */
const STOP_MIN = 2;
const WAIT_MIN = 4;
const CHANGE_MIN = 5;
const FAR = 25000; // metres: past this the metro is no way to get there

export const LINES = DATA.lines;
export const STATIONS = Object.fromEntries(Object.entries(DATA.stations).map(([id, { ar, en, at }]) => [id, { id, ar, en, lng: at[0], lat: at[1], lines: LINES.filter(l => l.stops.includes(id)) }]));
export const stationName = (id, locale) => STATIONS[id][locale === 'ar' ? 'ar' : 'en'];
/** Line 3 is stored once per branch; people know it as one line. */
export const linesAt = id => STATIONS[id].lines.filter((l, i, all) => all.findIndex(x => x.ar === l.ar) === i);

const toStation = meters => (meters < 1800 ? { how: 'walk', minutes: Math.max(1, Math.round((meters * 1.3) / 75)) } : { how: 'ride', minutes: Math.round((meters * 1.3) / 400) + 5 });

/** Quickest way from one station to another: { minutes, stops, rides: [{ line, from, to, stops, ends }] }. */
export function metroTrip(from, to) {
	if (from === to) return null;
	const best = new Map();
	const queue = STATIONS[from].lines.map(line => ({ line, id: from, cost: WAIT_MIN, back: null }));
	while (queue.length) {
		queue.sort((a, b) => a.cost - b.cost);
		const now = queue.shift();
		const key = `${now.line.id}:${now.id}`;
		if (best.has(key)) continue;
		best.set(key, now);
		if (now.id === to) return describe(now);
		const at = now.line.stops.indexOf(now.id);
		for (const id of [now.line.stops[at - 1], now.line.stops[at + 1]]) if (id) queue.push({ line: now.line, id, cost: now.cost + STOP_MIN, back: now });
		for (const line of STATIONS[now.id].lines) if (line !== now.line) queue.push({ line, id: now.id, cost: now.cost + CHANGE_MIN, back: now });
	}
	return null;
}

function describe(last) {
	const path = [];
	for (let step = last; step; step = step.back) path.unshift(step);
	const rides = [];
	for (const { line, id } of path) {
		const ride = rides.at(-1);
		if (ride?.line === line) ride.ids.push(id);
		else rides.push({ line, ids: [id] });
	}
	const real = rides.filter(ride => ride.ids.length > 1).map(({ line, ids }) => ({ line, from: ids[0], to: ids.at(-1), stops: ids.length - 1, ends: endsOf(line, ids[0], ids.at(-1)) }));
	return { minutes: last.cost, stops: real.reduce((sum, r) => sum + r.stops, 0), rides: real };
}

/** The names on the front of the trains that will do: both branches, while they still run together. */
function endsOf(line, from, to) {
	return LINES.filter(l => l.ar === line.ar && l.stops.includes(from) && l.stops.includes(to))
		.map(l => (l.stops.indexOf(from) < l.stops.indexOf(to) ? l.stops.at(-1) : l.stops[0]))
		.filter((id, i, all) => all.indexOf(id) === i);
}

export const nearestStations = (point, count = 3) => Object.values(STATIONS).map(s => ({ id: s.id, meters: metersBetween(point, s) })).sort((a, b) => a.meters - b.meters).slice(0, count);

/** From any point to any other by metro, with the way to the first station and from the last one. Null when it is no use. */
export function metroBetween(a, b) {
	let best = null;
	for (const start of nearestStations(a)) {
		for (const end of nearestStations(b)) {
			if (start.meters > FAR || end.meters > FAR) continue;
			const trip = metroTrip(start.id, end.id);
			if (!trip) continue;
			const access = { ...toStation(start.meters), id: start.id, meters: start.meters };
			const leave = { ...toStation(end.meters), id: end.id, meters: end.meters };
			const minutes = access.minutes + trip.minutes + leave.minutes;
			if (!best || minutes < best.minutes) best = { ...trip, minutes, access, leave };
		}
	}
	return best;
}

/** The track of one ride, to draw on the map. */
export function rideTrack({ line, from, to }) {
	const nearest = id => {
		const gaps = line.path.map(([lng, lat]) => metersBetween(STATIONS[id], { lng, lat }));
		return gaps.indexOf(Math.min(...gaps));
	};
	const [a, b] = [nearest(from), nearest(to)];
	return a <= b ? line.path.slice(a, b + 1) : line.path.slice(b, a + 1).reverse();
}
