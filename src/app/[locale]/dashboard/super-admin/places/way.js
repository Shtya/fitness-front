import { metersBetween } from './places-lib';

const rad = deg => (deg * Math.PI) / 180;
const SPEED = { car: 'routed-car', foot: 'routed-foot' };

async function ask(url) {
	const response = await fetch(url, { signal: AbortSignal.timeout(12000), referrerPolicy: 'strict-origin-when-cross-origin' });
	if (!response.ok) throw new Error(String(response.status));
	const route = (await response.json()).routes?.[0];
	if (!route) throw new Error('no road');
	return buildRoute(route);
}

/** The road from one point to another with its turns. The second service knows cars only. */
export async function askWay(from, to, mode) {
	const query = `${from.lng},${from.lat};${to.lng},${to.lat}?steps=true&overview=false&geometries=geojson`;
	try {
		return await ask(`https://routing.openstreetmap.de/${SPEED[mode]}/route/v1/driving/${query}`);
	} catch (err) {
		if (mode !== 'car') throw err;
		return ask(`https://router.project-osrm.org/route/v1/driving/${query}`);
	}
}

/** Which way a manoeuvre goes, or '' for one that needs nothing from him (the street only changes its name). */
function turnOf({ type, modifier = 'straight' }) {
	if (type === 'depart' || type === 'arrive') return type;
	if (/roundabout|rotary/.test(type)) return type.startsWith('exit') ? '' : 'round';
	if (type === 'notification' || type === 'new name') return '';
	if (modifier === 'uturn') return 'uturn';
	if (modifier === 'straight') return type === 'continue' || type === 'turn' || type === 'merge' ? '' : 'straight';
	return modifier.replace(' ', '-');
}

/** One line with the distance along it at each point, and the turns placed on that same measure. */
export function buildRoute(route) {
	const line = [];
	const along = [];
	const steps = [];
	for (const step of route.legs.flatMap(leg => leg.steps)) {
		for (const [lng, lat] of step.geometry.coordinates) {
			const last = line.at(-1);
			if (last && last.lat === lat && last.lng === lng) continue;
			along.push(last ? along.at(-1) + metersBetween(last, { lat, lng }) : 0);
			line.push({ lat, lng });
		}
		const [lng, lat] = step.maneuver.location;
		const turn = turnOf(step.maneuver);
		// The step begins where the one before it ended: count back over this step's own length.
		if (turn) steps.push({ turn, name: step.name || step.ref || '', exit: step.maneuver.exit, lat, lng, at: turn === 'arrive' ? along.at(-1) : Math.max(0, along.at(-1) - lengthOf(step.geometry.coordinates)) });
	}
	return { meters: along.at(-1) || 0, minutes: Math.max(1, Math.round(route.duration / 60)), line, along, steps };
}

const lengthOf = points => points.slice(1).reduce((sum, [lng, lat], i) => sum + metersBetween({ lng: points[i][0], lat: points[i][1] }, { lng, lat }), 0);

/** Where on the road he is: metres along it, and metres away from it. Where a road passes twice, the pass nearest the last one. */
export function progressOn({ line, along }, point, last = 0) {
	const kx = 111320 * Math.cos(rad(point.lat));
	const spots = [];
	for (let i = 1; i < line.length; i += 1) {
		const ax = (line[i - 1].lng - point.lng) * kx;
		const ay = (line[i - 1].lat - point.lat) * 110540;
		const dx = (line[i].lng - line[i - 1].lng) * kx;
		const dy = (line[i].lat - line[i - 1].lat) * 110540;
		const part = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
		spots.push({ off: Math.hypot(ax + dx * part, ay + dy * part), at: along[i - 1] + (along[i] - along[i - 1]) * part });
	}
	if (!spots.length) return { at: 0, off: 0 };
	const nearest = Math.min(...spots.map(s => s.off));
	return spots.filter(s => s.off <= nearest + 12).sort((a, b) => Math.abs(a.at - last) - Math.abs(b.at - last))[0];
}

export function pointAt({ line, along }, meters) {
	const i = Math.max(1, along.findIndex(m => m >= meters));
	if (along.at(-1) <= meters || line.length < 2) return line.at(-1);
	const part = (meters - along[i - 1]) / (along[i] - along[i - 1] || 1);
	return { lat: line[i - 1].lat + (line[i].lat - line[i - 1].lat) * part, lng: line[i - 1].lng + (line[i].lng - line[i - 1].lng) * part };
}

/** Compass direction of the road just ahead. */
export function headingAt(route, meters) {
	const a = pointAt(route, Math.min(meters, Math.max(0, route.meters - 20)));
	const b = pointAt(route, Math.min(meters + 20, route.meters));
	return (Math.atan2((b.lng - a.lng) * Math.cos(rad(a.lat)), b.lat - a.lat) * 180) / Math.PI;
}

export const restOf = (route, meters) => [pointAt(route, meters), ...route.line.filter((_, i) => route.along[i] > meters)];

/** The turn he has not reached yet, and the one after it. */
export function nextTurn(route, meters) {
	const i = route.steps.findIndex(s => s.turn !== 'depart' && s.at > meters + 6);
	const step = i < 0 ? route.steps.at(-1) : route.steps[i];
	return { step, index: i < 0 ? route.steps.length - 1 : i, meters: Math.max(0, step.at - meters), after: i < 0 ? null : route.steps[i + 1] || null };
}

/** When to speak: once from afar and once at the corner. */
export const CALL = { car: { far: 300, near: 45 }, foot: { far: 70, near: 18 } };
