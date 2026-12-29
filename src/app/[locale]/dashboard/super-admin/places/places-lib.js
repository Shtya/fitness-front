const R = 6371000;
const rad = deg => (deg * Math.PI) / 180;

/** Straight-line metres between two { lat, lng } points. */
export function metersBetween(a, b) {
	const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
	return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function distanceText(meters, t) {
	if (meters < 995) return `${Math.max(10, Math.round(meters / 10) * 10)} ${t.m}`;
	const km = meters / 1000;
	return `${km < 20 ? Number(km.toFixed(1)) : Math.round(km)} ${t.km}`;
}

export function durationText(minutes, t) {
	const hours = Math.floor(minutes / 60);
	return [hours && `${hours} ${t.h}`, (minutes % 60 || !hours) && `${minutes % 60} ${t.min}`].filter(Boolean).join(' ');
}

/** "12 km · 20 min", or "9 km · straight line" when the road is not known. */
export const sizeText = (size, t) => `${distanceText(size.meters, t)} · ${size.straight ? t.lineStraight : durationText(size.minutes, t)}`;

const latin = text => text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/،/g, ',').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
const readable = text => {
	try {
		return decodeURIComponent(text);
	} catch {
		return text;
	}
};
const N = '([-+]?\\d{1,3}(?:\\.\\d+)?)';
const PAIR = `${N}\\s*,[\\s+]*${N}`;
/** Most exact first: a Google link holds the place itself (!3d!4d) and also the middle of the screen (@). */
const IN_LINK = [
	`!3d${N}!4d${N}`,
	`[?&](?:q|query|ll|destination|daddr|coordinate|center)=(?:loc:)?${PAIR}`,
	`/dir/.*/${PAIR}(?=[/?]|$)`,
	`/(?:place|search)/${PAIR}`,
	`[?&]mlat=${N}&mlon=${N}`,
	`#map=[\\d.]+/${N}/${N}`,
	`@${PAIR}`,
	`geo:${PAIR}`,
].map(pattern => new RegExp(pattern, 'i'));
const LAT = new RegExp(`(?:lat(?:itude)?|عرض)["'\\s:=]*${N}`, 'i');
const LNG = new RegExp(`(?:longitude|long|lon|lng|طول)["'\\s:=]*${N}`, 'i');
const DEGREES = /(\d{1,3}(?:\.\d+)?)\s*[°º]?\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:\.\d+)?)\s*(?:["″”]|'')\s*)?([NSEW])(?![a-z])/gi;

const valid = (lat, lng) => {
	const point = { lat: Number(lat), lng: Number(lng) };
	return Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180 ? point : null;
};

/** A point out of a full map link or coordinates in any common way of writing them; null for anything else. */
export function parsePoint(raw) {
	const text = latin(readable(String(raw || ''))).trim();
	if (/https?:|geo:/i.test(text)) {
		for (const pattern of IN_LINK) {
			const found = text.match(pattern);
			const point = found && valid(found[1], found[2]);
			if (point) return point;
		}
	}
	const lat = text.match(LAT);
	const lng = text.match(LNG);
	if (lat && lng) return valid(lat[1], lng[1]);
	if (!/https?:/i.test(text) || text.includes('°')) {
		const parts = [...text.matchAll(DEGREES)].map(([, d, m = 0, s = 0, side]) => ({ side: side.toUpperCase(), value: (Number(d) + m / 60 + s / 3600) * (/[SW]/i.test(side) ? -1 : 1) }));
		const ns = parts.find(p => 'NS'.includes(p.side));
		const ew = parts.find(p => 'EW'.includes(p.side));
		if (ns && ew) return valid(ns.value, ew.value);
	}
	if (/https?:/i.test(text)) return null;
	const pair = text.match(new RegExp(`^[(\\[]?${N}\\s*[,;\\s]\\s*${N}[)\\]]?$`)) || text.match(/(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/);
	return pair ? valid(pair[1], pair[2]) : null;
}

const MAP_LINK = /(?:https?:\/\/)?(?:maps\.app\.goo\.gl|goo\.gl|g\.co|(?:[a-z0-9-]+\.)*google\.[a-z.]+|maps\.apple(?:\.com)?|(?:www\.|ul\.)?waze\.com|(?:www\.)?openstreetmap\.org|osm\.org)\/[^\s<>"]+/i;
/** The map link inside pasted text, or ''. */
export function linkIn(text) {
	const found = String(text || '').match(MAP_LINK)?.[0] || '';
	return found && !/^https?:/i.test(found) ? `https://${found}` : found;
}

/** What the sender called the place: the line above the link, or the name inside the link. */
export function nameIn(text, urls = []) {
	const line = String(text || '').split('\n').map(l => l.trim()).find(l => l && !linkIn(l) && !parsePoint(l));
	if (line) return line.slice(0, 120);
	for (const url of urls) {
		const found = url.match(/\/maps\/(?:place|search)\/([^/?@]+)/) || url.match(/[?&](?:q|query)=([^&]+)/);
		const name = found ? readable(found[1].replace(/\+/g, ' ')).trim() : '';
		if (name && !parsePoint(name) && !/^\d+$/.test(name)) return name.slice(0, 120);
	}
	return '';
}

const CODE = '23456789CFGHJMPQRVWX';
/** The Google plus code in a text ("3RQC+2V القاهرة"): the code, and the area written beside it. */
export function plusCodeIn(text) {
	const found = String(text || '').match(/(?:^|[\s,،/])((?:[2-9CFGHJMPQRVWX]{2}){2,4}\+[2-9CFGHJMPQRVWX]{2,3})(?=$|[\s,،])/i);
	return found ? { code: found[1].toUpperCase(), area: text.replace(found[1], '').replace(/^[\s,،]+|[\s,،]+$/g, '') } : null;
}

/** The middle of a plus code. A short one is the nearest match to the point given. */
export function plusCodePoint(code, near) {
	const missing = 8 - code.indexOf('+');
	let digits = code.replace('+', '').slice(0, 10);
	if (missing) {
		const [lat, lng] = [near.lat + 90, near.lng + 180];
		const head = [lat / 20, lng / 20, lat % 20, lng % 20].map(n => CODE[Math.floor(n)]).join('');
		digits = head.slice(0, missing) + digits;
	}
	let [lat, lng, step] = [-90, -180, 400];
	for (let i = 0; i < digits.length; i += 2) {
		step /= 20;
		lat += CODE.indexOf(digits[i]) * step;
		lng += CODE.indexOf(digits[i + 1]) * step;
	}
	const point = { lat: lat + step / 2, lng: lng + step / 2 };
	if (missing) {
		const size = 20 ** (2 - missing / 2);
		for (const side of ['lat', 'lng']) {
			if (point[side] - near[side] > size / 2) point[side] -= size;
			else if (near[side] - point[side] > size / 2) point[side] += size;
		}
	}
	return point;
}

export const tripOf = places => places.filter(p => p.tripOrder !== null).sort((a, b) => a.tripOrder - b.tripOrder);

export function moved(ids, id, step) {
	const from = ids.indexOf(id);
	const to = from + step;
	if (from < 0 || to < 0 || to >= ids.length) return ids;
	const next = [...ids];
	[next[from], next[to]] = [next[to], next[from]];
	return next;
}

/** Close enough to call it arrived; a weak GPS fix gets more room, up to 120 m. */
export const hasArrived = (meters, accuracy = 0) => meters <= Math.min(120, Math.max(60, accuracy));

/** Buses, metro and walking in Google Maps, from one point to another. */
export const transitUrl = (from, to) => `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=transit`;

/** Google's own satellite page, framed: the sharpest pictures there are without a paid key. */
export const closeUpUrl = (point, locale) => `https://maps.google.com/maps?q=${point.lat},${point.lng}&t=k&z=20&hl=${locale}&output=embed`;

async function getJson(url, wait = 15000) {
	const response = await fetch(url, { signal: AbortSignal.timeout(wait), referrerPolicy: 'strict-origin-when-cross-origin' });
	if (!response.ok) throw new Error(String(response.status));
	return response.json();
}

const KIND = { bus_station: 'stand', hospital: 'hospital', clinic: 'hospital', pharmacy: 'pharmacy', place_of_worship: 'mosque', school: 'school', university: 'school', college: 'school', bank: 'bank', atm: 'bank', fuel: 'fuel', parking: 'parking', company: 'company', station: 'station', stop: 'station', halt: 'station', platform: 'station', restaurant: 'food', cafe: 'cafe', fast_food: 'food', fitness_centre: 'gym', sports_centre: 'gym' };
const AREA = /^(city|town|village|suburb|district|neighbourhood|quarter|locality|hamlet|state|county)$/;
const AROUND = 2.5; // degrees: about 270 km each way

let suggestBackAt = 0;
/** The free suggestion service, left alone for two minutes after it fails so typing never hangs on it. */
async function photon(text, view, more) {
	if (Date.now() < suggestBackAt) throw new Error('resting');
	const query = new URLSearchParams({ q: text, limit: '20', lang: 'default', lat: view.lat.toFixed(2), lon: view.lng.toFixed(2), zoom: '9', ...more });
	try {
		return (await getJson(`https://photon.komoot.io/api/?${query}`, 5000)).features;
	} catch (err) {
		suggestBackAt = Date.now() + 120000;
		throw err;
	}
}

/**
 * Names over the whole map while he types. The region he works in comes first, areas and stations
 * before shops that carry the same name; the rest of the world fills what is left.
 */
export async function suggest(text, view) {
	const bbox = [view.lng - AROUND, view.lat - AROUND, view.lng + AROUND, view.lat + AROUND].map(n => n.toFixed(2)).join(',');
	const near = await photon(text, view, { bbox });
	const far = near.length < 5 ? await photon(text, view, { limit: '6' }).catch(() => []) : [];
	const rank = ({ properties: p }) => (AREA.test(p.osm_value) || AREA.test(p.type) || /^(station|stand)$/.test(KIND[p.osm_value]) ? 0 : 1);
	const away = ({ geometry: { coordinates: [lng, lat] } }) => metersBetween(view, { lat, lng });
	const other = item => (item.properties.name === text.trim() && away(item) < 80000 ? 0 : 1);
	const items = [];
	for (const { geometry, properties: p } of [...near.sort((a, b) => rank(a) - rank(b) || other(a) - other(b) || away(a) - away(b)), ...far]) {
		const [lng, lat] = geometry.coordinates;
		const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ');
		// A station is on the map many times over: once per platform and stop.
		if (!name || items.some(x => x.name === name && metersBetween(x, { lat, lng }) < 700)) continue;
		const address = [...new Set([p.street, p.district, p.city, p.state, p.country])].filter(part => part && part !== name).slice(0, 3).join('، ');
		items.push({ id: `${p.osm_type}${p.osm_id}`, name, address, lat, lng, icon: KIND[p.osm_value] || (p.osm_key === 'shop' ? 'shop' : 'pin') });
	}
	return items.slice(0, 10);
}

/** What can be asked for around him, by the type each one is saved as. */
export const NEARBY = { pharmacy: 'amenity:pharmacy', hospital: 'amenity:hospital', stand: 'amenity:bus_station', fuel: 'amenity:fuel', bank: 'amenity:atm', mosque: 'amenity:place_of_worship', shop: 'shop:supermarket', food: 'amenity:restaurant', cafe: 'amenity:cafe', parking: 'amenity:parking', gym: 'leisure:fitness_centre' };

/** The nearest of one type, closest first. The point is sent rounded to about 100 metres. */
export async function nearby(type, point, label) {
	const query = new URLSearchParams({ lat: point.lat.toFixed(3), lon: point.lng.toFixed(3), radius: '6', limit: '25', lang: 'default', osm_tag: NEARBY[type] });
	const { features } = await getJson(`https://photon.komoot.io/reverse?${query}`, 9000);
	return features
		.map(({ geometry: { coordinates: [lng, lat] }, properties: p }) => ({ id: `${p.osm_type}${p.osm_id}`, name: p.name || label, address: [...new Set([p.street, p.district || p.locality, p.city])].filter(Boolean).slice(0, 2).join('، '), lat, lng, icon: type }))
		.sort((a, b) => metersBetween(point, a) - metersBetween(point, b))
		.slice(0, 12);
}

/** The search behind Enter. The second service allows whole searches only, never one per letter typed. */
export async function searchMap(text, view, locale) {
	const quick = await suggest(text, view).catch(() => []);
	if (quick.length) return quick;
	const ask = more => getJson(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '10', 'accept-language': locale, q: text, ...more })}`, 10000);
	const viewbox = [view.lng - AROUND, view.lat + AROUND, view.lng + AROUND, view.lat - AROUND].join(',');
	let rows = await ask({ viewbox, bounded: '1' });
	if (!rows.length) rows = await ask({});
	const items = rows.map(row => {
		const [first, ...rest] = row.display_name.split(/[,،]/).map(part => part.trim());
		return { id: row.place_id, name: row.name || first, address: rest.slice(0, 3).join('، '), lat: Number(row.lat), lng: Number(row.lon), icon: KIND[row.type] || 'pin' };
	});
	return items.filter((item, i) => !items.slice(0, i).some(x => x.name === item.name && metersBetween(x, item) < 700));
}

/** The road through the points in order: total, each leg, and the line to draw. Times are by car without traffic. */
export async function roadThrough(points) {
	const path = points.map(p => `${p.lng},${p.lat}`).join(';');
	const data = await getJson(`https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`);
	const route = data.routes?.[0];
	if (!route) throw new Error('no road');
	const size = part => ({ meters: part.distance, minutes: Math.max(1, Math.round(part.duration / 60)) });
	return { ...size(route), legs: route.legs.map(size), line: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]) };
}

/** Road length and car time from one place to each of the others; null where no road was found. */
export async function roadLengths(from, others) {
	const sizes = [];
	for (let i = 0; i < others.length; i += 80) {
		const path = [from, ...others.slice(i, i + 80)].map(p => `${p.lng},${p.lat}`).join(';');
		const data = await getJson(`https://router.project-osrm.org/table/v1/driving/${path}?sources=0&annotations=duration,distance`);
		data.distances[0].slice(1).forEach((meters, j) => {
			const seconds = data.durations[0][j + 1];
			sizes.push(meters === null || seconds === null ? null : { meters, minutes: Math.max(1, Math.round(seconds / 60)) });
		});
	}
	return sizes;
}

/**
 * Where each line's label goes: its middle, or further along when that spot is taken.
 * Works in screen pixels; `taken` holds the centres and half sizes of what is already there.
 */
export function labelSpots(lines, taken, half = { x: 96, y: 25 }) {
	const boxes = [...taken];
	const clash = p => boxes.filter(b => Math.abs(b.x - p.x) < b.hx + half.x && Math.abs(b.y - p.y) < b.hy + half.y).length;
	return lines.map(({ a, b }) => {
		let best = null;
		// On the line itself first; when lines run side by side, just above or below it.
		const tries = [0, 1, -1, 2, -2, 3, -3].flatMap(side => [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map(part => [part, side * (half.y * 2 + 4)]));
		for (const [part, side] of tries) {
			const p = { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part + side };
			const n = clash(p);
			if (!best || n < best.n) best = { ...p, n };
			if (!n) break;
		}
		boxes.push({ x: best.x, y: best.y, hx: half.x, hy: half.y });
		return { x: best.x, y: best.y };
	});
}

/** The same shape measured in straight lines, for when the road service does not answer. */
export function straightThrough(points) {
	const legs = points.slice(1).map((p, i) => ({ meters: metersBetween(points[i], p) }));
	return { meters: legs.reduce((sum, leg) => sum + leg.meters, 0), legs, line: points.map(p => [p.lat, p.lng]), straight: true };
}
