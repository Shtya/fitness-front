import { LINES, STATIONS } from './metro';

const NONE = { type: 'FeatureCollection', features: [] };
const SETS = ['ring', 'plan', 'metro', 'stops', 'joins', 'road', 'way'];
export const line = (coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates } });
export const set = features => ({ type: 'FeatureCollection', features });

/** The circle his real position is inside of. */
export function ring({ lat, lng, accuracy }) {
	const kx = 111320 * Math.cos((lat * Math.PI) / 180);
	const points = Array.from({ length: 49 }, (_, i) => [lng + (Math.cos((i * Math.PI) / 24) * accuracy) / kx, lat + (Math.sin((i * Math.PI) / 24) * accuracy) / 110540]);
	return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [points] } };
}

export const metroLines = () => set(LINES.map(l => line(l.path, { color: l.color })));
export const metroStops = locale => set(Object.values(STATIONS).map(s => ({ type: 'Feature', properties: { id: s.id, name: locale === 'ar' ? s.ar : s.en, color: s.lines[0].color, change: new Set(s.lines.map(l => l.ar)).size > 1 }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })));

const ROUND = { 'line-cap': 'round', 'line-join': 'round' };
const solid = ['!', ['to-boolean', ['get', 'straight']]];
const dashed = ['to-boolean', ['get', 'straight']];
const path = (id, source, color, width, more = {}) => ({ id, type: 'line', source, layout: ROUND, ...more, paint: { 'line-color': color, 'line-width': width, ...more.paint } });

/** Everything of ours that lies flat on the map, added to whichever style is chosen. */
export function dress(style, data) {
	const sources = { ...style.sources };
	for (const id of SETS) sources[`my-${id}`] = { type: 'geojson', data: data[id] || NONE };
	return {
		...style,
		sources,
		layers: [
			...style.layers,
			{ id: 'my-ring', type: 'fill', source: 'my-ring', paint: { 'fill-color': '#2563eb', 'fill-opacity': 0.13 } },
			path('my-metro-edge', 'my-metro', '#fff', 6, { paint: { 'line-opacity': 0.85 } }),
			path('my-metro', 'my-metro', ['get', 'color'], 3.5),
			path('my-plan', 'my-plan', '#7c3aed', 5, { filter: solid, paint: { 'line-opacity': 0.6 } }),
			path('my-plan-straight', 'my-plan', '#7c3aed', 4, { filter: dashed, layout: { 'line-cap': 'butt' }, paint: { 'line-dasharray': [2, 2] } }),
			path('my-joins-edge', 'my-joins', '#fff', 5),
			path('my-joins', 'my-joins', '#0f172a', 2.5),
			path('my-road-edge', 'my-road', '#fff', 8, { filter: solid }),
			path('my-road', 'my-road', '#2563eb', 5, { filter: solid }),
			path('my-road-straight', 'my-road', '#2563eb', 3, { filter: dashed, layout: { 'line-cap': 'butt' }, paint: { 'line-dasharray': [2, 2] } }),
			path('my-way-edge', 'my-way', '#fff', 11, { filter: solid }),
			path('my-way', 'my-way', ['get', 'color'], 7, { filter: solid }),
			path('my-way-straight', 'my-way', ['get', 'color'], 4, { filter: dashed, layout: { 'line-cap': 'butt' }, paint: { 'line-dasharray': [1.5, 1.5] } }),
			{ id: 'my-stops', type: 'circle', source: 'my-stops', minzoom: 9.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['get', 'change'], 4, 2.5], 14, ['case', ['get', 'change'], 8, 6]], 'circle-color': '#fff', 'circle-stroke-color': ['case', ['get', 'change'], '#0f172a', ['get', 'color']], 'circle-stroke-width': 2.5 } },
			{ id: 'my-stop-names', type: 'symbol', source: 'my-stops', minzoom: 11.5, layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12.5, 'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.8, 'text-optional': true }, paint: { 'text-color': '#0f172a', 'text-halo-color': '#fff', 'text-halo-width': 1.8 } },
		],
	};
}

export const pour = (map, data) => SETS.forEach(id => map.getSource(`my-${id}`)?.setData(data[id] || NONE));
