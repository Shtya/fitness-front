/* Free maps that need no key. The vector ones keep street names upright and in Arabic while the map turns. */
const FREE = 'https://tiles.openfreemap.org';
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const BY_ESRI = 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> and contributors';
const BY_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
export const LOOKS = ['streets', 'detail', 'satellite', 'hybrid', 'terrain'];

const raster = (tiles, more) => ({ type: 'raster', tiles, tileSize: 256, ...more });
const plain = (sources, layers) => ({ version: 8, glyphs: `${FREE}/fonts/{fontstack}/{range}.pbf`, sources, layers });
const dim = dark => (dark ? { 'raster-brightness-max': 0.72, 'raster-saturation': -0.35 } : {});
/* Zoom 18 exists everywhere; 19 only in places, and the server is asked to leave gaps empty so 18 shows through. */
const PHOTO = { photo: raster([ESRI], { maxzoom: 18, attribution: BY_ESRI }), close: raster([`${ESRI}?blankTile=false`], { minzoom: 19, maxzoom: 19 }) };
const PHOTO_LAYERS = [{ id: 'photo', type: 'raster', source: 'photo' }, { id: 'close', type: 'raster', source: 'close', minzoom: 18 }];
const OSM = dark => plain({ osm: raster(['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], { maxzoom: 19, attribution: BY_OSM }) }, [{ id: 'osm', type: 'raster', source: 'osm', paint: dim(dark) }]);

const known = {};
const vector = name => {
	known[name] ||= fetch(`${FREE}/styles/${name}`, { signal: AbortSignal.timeout(9000) }).then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).catch(err => {
		delete known[name];
		throw err;
	});
	return known[name].then(structuredClone);
};
const named = (style, locale) => {
	const text = ['coalesce', ['get', `name:${locale}`], ['get', 'name']];
	for (const { layout } of style.layers) if (JSON.stringify(layout?.['text-field'] || '').includes('name')) layout['text-field'] = text;
	return style;
};

/** The whole style for one look. When the vector map can't be reached, the plain street pictures stand in. */
export async function styleFor(look, dark, locale) {
	if (look === 'detail') return OSM(dark);
	if (look === 'satellite') return plain(PHOTO, PHOTO_LAYERS);
	if (look === 'terrain') return plain({ topo: raster(['a', 'b', 'c'].map(s => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`), { maxzoom: 17, attribution: `${BY_OSM}, <a href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a>` }) }, [{ id: 'topo', type: 'raster', source: 'topo', paint: dim(dark) }]);
	if (look === 'hybrid') {
		try {
			const { sources, sprite, glyphs, layers } = named(await vector('liberty'), locale);
			const words = layers.filter(l => l.type === 'symbol' && !/shield|arrow/.test(l.id)).map(l => ({ ...l, paint: { ...l.paint, 'text-color': '#fff', 'text-halo-color': 'rgb(0 0 0 / 0.8)', 'text-halo-width': 1.4 } }));
			return { version: 8, sprite, glyphs, sources: { ...PHOTO, openmaptiles: sources.openmaptiles }, layers: [...PHOTO_LAYERS, ...words] };
		} catch {
			return plain(PHOTO, PHOTO_LAYERS);
		}
	}
	try {
		return named(await vector(dark ? 'fiord' : 'liberty'), locale);
	} catch {
		return OSM(dark);
	}
}
