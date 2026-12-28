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

export const directionsUrl = place => `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}&travelmode=transit`;

async function getJson(url) {
	const response = await fetch(url, { signal: AbortSignal.timeout(15000), referrerPolicy: 'strict-origin-when-cross-origin' });
	if (!response.ok) throw new Error(String(response.status));
	return response.json();
}

/** Names on OpenStreetMap. Called on submit only: the service does not allow search-as-you-type. */
export async function searchMap(text, locale, near) {
	const query = new URLSearchParams({ format: 'jsonv2', limit: '6', 'accept-language': locale, q: text });
	if (near) query.set('viewbox', [near.lng - 0.6, near.lat + 0.6, near.lng + 0.6, near.lat - 0.6].join(','));
	const rows = await getJson(`https://nominatim.openstreetmap.org/search?${query}`);
	return rows.map(row => ({
		id: row.place_id,
		name: row.name || row.display_name.split(/[,،]/)[0],
		address: row.display_name,
		lat: Number(row.lat),
		lng: Number(row.lon),
	}));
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

/** The same shape measured in straight lines, for when the road service does not answer. */
export function straightThrough(points) {
	const legs = points.slice(1).map((p, i) => ({ meters: metersBetween(points[i], p) }));
	return { meters: legs.reduce((sum, leg) => sum + leg.meters, 0), legs, line: points.map(p => [p.lat, p.lng]), straight: true };
}
