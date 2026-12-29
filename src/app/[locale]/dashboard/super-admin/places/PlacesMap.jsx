'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, LoaderCircle, LocateFixed, Minus, Plus } from 'lucide-react';
import { ICONS } from './place-icons';
import { labelSpots, sizeText } from './places-lib';
import smoothZoom from './smooth-zoom';

const CAIRO = [30.0444, 31.2357];
/** How much of the map's bottom the phone's sheet and bar cover. On a computer the panel is beside the map. */
function covered(m) {
	const side = m.getContainer().closest('.pl').querySelector('.pl-side');
	if (getComputedStyle(side).position !== 'absolute') return 0;
	return 70 + (side.closest('.is-closed') ? 0 : side.offsetHeight);
}
/** Keeps pins out from under the search and the buttons. */
const padOf = m => ({ paddingTopLeft: [m.getSize().x < 600 ? 62 : 74, covered(m) ? 96 : 150], paddingBottomRight: [m.getSize().x < 600 ? 44 : 74, covered(m) + (covered(m) ? 30 : 60)] });
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Glides to a point and leaves it in the middle of what can be seen. */
function glide(m, { lat, lng }, zoom) {
	const centre = m.unproject(m.project([lat, lng], zoom).add([0, covered(m) / 2]), zoom);
	if (calm()) m.setView(centre, zoom, { animate: false });
	else if (Math.abs(zoom - m.getZoom()) < 0.01 && m.getBounds().contains(centre)) m.panTo(centre, { duration: 0.6, easeLinearity: 0.2 });
	else m.flyTo(centre, zoom, { duration: 1.1 });
}
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const BY_ESRI = 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> and contributors';
const BY_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
const MAX_ZOOM = 21; // past the last real picture the tiles are enlarged
const esri = (layer, native, more) => [`${ESRI}/${layer}/MapServer/tile/{z}/{y}/{x}`, { maxNativeZoom: native, attribution: BY_ESRI, ...more }];
/* Zoom 18 exists everywhere; 19 only in places, and the server is asked to leave gaps empty so 18 shows through. */
const PHOTO = [esri('World_Imagery', 18), [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false`, { minZoom: 19, maxNativeZoom: 19 }]];
/* Esri's clearest pictures, mostly over cities; sometimes older than the normal ones. */
const CLEAREST = ['https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { minZoom: 14, maxNativeZoom: 19 }];
const NAMES = [esri('Reference/World_Transportation', 18), esri('Reference/World_Boundaries_and_Places', 18)];
const STYLES = {
	streets: [['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, attribution: BY_OSM }]],
	detail: [esri('World_Street_Map', 18)],
	sharp: [...PHOTO, CLEAREST],
	satellite: PHOTO,
	hybrid: [...PHOTO, ...NAMES],
	terrain: [['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxNativeZoom: 17, attribution: `${BY_OSM}, <a href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a>` }]],
};

/** Built from nodes, not an HTML string, so a place name can never become markup. */
function pin({ glyph, color, label, badge, state = '' }) {
	const box = document.createElement('div');
	box.className = `pl-pin is-${color} ${state}`;
	const head = box.appendChild(document.createElement('span'));
	head.className = 'pl-pin__head';
	if (badge) head.appendChild(document.createElement('span')).textContent = badge;
	else if (glyph) head.append(glyph.cloneNode(true));
	if (label) {
		const name = box.appendChild(document.createElement('span'));
		name.className = 'pl-pin__name';
		name.dir = 'auto';
		name.textContent = label;
	}
	return L.divIcon({ html: box, className: '', iconSize: [34, 42], iconAnchor: [17, 42] });
}

function lineLabel(text, ends, action, onDrop) {
	const box = document.createElement('div');
	box.className = 'pl-size';
	const words = box.appendChild(document.createElement('span'));
	words.textContent = text;
	words.appendChild(document.createElement('small')).textContent = ends;
	const drop = box.appendChild(document.createElement('button'));
	drop.type = 'button';
	drop.title = action;
	drop.setAttribute('aria-label', `${action}: ${text}`);
	drop.textContent = '×';
	L.DomEvent.disableClickPropagation(box);
	L.DomEvent.on(drop, 'click', onDrop);
	return L.divIcon({ html: box, className: '', iconSize: [0, 0] });
}

export default function PlacesMap({ showAll, viewRef, status, onLocate, fromId, lines, onDropLine, look, onLook, plan, places, stops, openId, targetId, draft, me, line, follow, focus, onFollow, onPick, onOpen, t }) {
	const boxRef = useRef(null);
	const glyphs = useRef(null);
	const map = useRef(null);
	const layers = useRef({});
	const on = useRef({});
	const zoom = useRef(null);
	const looks = useRef(null);
	const [choosing, setChoosing] = useState(false);
	on.current = { onFollow, onPick, onOpen, onDropLine };

	useEffect(() => {
		const m = L.map(boxRef.current, { zoomControl: false, center: CAIRO, zoom: 11, minZoom: 3, maxZoom: MAX_ZOOM, zoomSnap: 0, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false });
		zoom.current = smoothZoom(m);
		m.attributionControl.setPrefix(false);
		m.on('click', event => on.current.onPick({ lat: event.latlng.lat, lng: event.latlng.wrap().lng }));
		m.on('dragstart', () => on.current.onFollow(false));
		layers.current = { tiles: L.layerGroup().addTo(m), places: L.layerGroup().addTo(m), plan: L.layerGroup().addTo(m), lines: L.layerGroup().addTo(m), road: L.layerGroup().addTo(m), me: L.layerGroup().addTo(m), draft: null };
		map.current = m;
		viewRef.current = () => ({ ...m.getCenter().wrap(), zoom: m.getZoom() });
		/* Until he moves the map himself, every place stays in view while the page settles into its size. */
		const fitAll = smooth => {
			const { all, touched } = layers.current;
			if (all?.length && !touched) m[smooth === true && !calm() ? 'flyToBounds' : 'fitBounds'](L.latLngBounds(all), { ...padOf(m), maxZoom: 15, animate: false, ...(smooth === true && !calm() ? { animate: true, duration: 0.9 } : null) });
		};
		layers.current.fitAll = fitAll;
		const touch = () => {
			layers.current.touched = true;
		};
		for (const event of ['pointerdown', 'wheel', 'keydown']) boxRef.current.parentElement.addEventListener(event, touch, { passive: true });
		let settle = 0;
		const resize = new ResizeObserver(() => {
			m.invalidateSize({ pan: false });
			clearTimeout(settle);
			settle = setTimeout(fitAll, 90); // once, when the header or the panel has stopped moving
		});
		resize.observe(boxRef.current);
		return () => {
			resize.disconnect();
			clearTimeout(settle);
			zoom.current.off();
			m.remove();
			map.current = null;
		};
	}, []);

	useEffect(() => {
		const group = layers.current.tiles;
		group.clearLayers();
		for (const [url, options] of STYLES[look] || STYLES.streets) L.tileLayer(url, { maxZoom: MAX_ZOOM, updateWhenIdle: false, keepBuffer: 3, referrerPolicy: 'strict-origin-when-cross-origin', ...options }).addTo(group);
	}, [look]);

	useEffect(() => {
		const group = layers.current.plan;
		group.clearLayers();
		if (plan) L.polyline(plan.line, { className: `pl-plan${plan.straight ? ' is-straight' : ''}`, interactive: false }).addTo(group).bringToBack();
	}, [plan]);

	/* A changed trip is shown whole, but not on the first load and never while following him. */
	const planKey = plan?.key;
	const firstPlan = useRef(true);
	useEffect(() => {
		if (!planKey) return;
		if (!firstPlan.current && !follow && !draft) map.current.fitBounds(L.latLngBounds(plan.line), { ...padOf(map.current), maxZoom: 16 });
		firstPlan.current = false;
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per trip
	}, [planKey]);

	useEffect(() => {
		const group = layers.current.places;
		group.clearLayers();
		for (const place of places) {
			if (draft?.id === place.id) continue;
			const stop = stops.findIndex(p => p.id === place.id);
			const state = [place.id === fromId && 'is-from', place.favorite && 'is-favorite', place.doneAt && 'is-done', place.id === targetId && 'is-target', place.id === openId && 'is-open'].filter(Boolean).join(' ');
			L.marker([place.lat, place.lng], {
				icon: pin({ glyph: glyphs.current.querySelector(`[data-icon="${place.icon}"] svg`), color: place.color, label: place.name, badge: stop >= 0 ? String(stop + 1) : '', state }),
				title: place.name,
				alt: place.name,
				zIndexOffset: place.id === openId || place.id === targetId ? 500 : place.favorite ? 250 : 0,
			}).on('click', () => on.current.onOpen(place.id)).addTo(group);
		}
		const first = !layers.current.all?.length;
		layers.current.all = places.map(p => [p.lat, p.lng]);
		if (first) layers.current.fitAll();
	}, [places, stops, openId, targetId, fromId, draft?.id]);

	/* Straight lines keep several distances readable; the number on them is the road. Labels are placed again at each zoom. */
	useEffect(() => {
		const group = layers.current.lines;
		const m = map.current;
		const draw = () => {
			group.clearLayers();
			const spot = p => m.latLngToLayerPoint([p.lat, p.lng]);
			const pins = places.map(p => ({ x: spot(p).x, y: spot(p).y - 10, hx: 40, hy: 32 }));
			const spots = labelSpots(lines.map(({ a, b }) => ({ a: spot(a), b: spot(b) })), pins);
			lines.forEach((line, i) => {
				L.polyline([[line.a.lat, line.a.lng], [line.b.lat, line.b.lng]], { className: 'pl-join', interactive: false }).addTo(group);
				const icon = lineLabel(line.size ? sizeText(line.size, t) : '…', t.lineTo(line.a.name, line.b.name), `${t.dropLine} ${t.lineTo(line.a.name, line.b.name)}`, () => on.current.onDropLine(line.id));
				L.marker(m.layerPointToLatLng([spots[i].x, spots[i].y]), { icon, keyboard: false, zIndexOffset: 700 }).addTo(group);
			});
		};
		draw();
		m.on('zoomend', draw);
		return () => m.off('zoomend', draw);
	}, [lines, places, t]);

	useEffect(() => {
		const keep = layers.current;
		if (!draft) {
			keep.draft?.remove();
			keep.draft = null;
			return;
		}
		const icon = pin({ glyph: glyphs.current.querySelector(`[data-icon="${draft.icon || 'pin'}"] svg`), color: draft.color || 'blue', state: 'is-draft' });
		if (keep.draft) keep.draft.setLatLng([draft.lat, draft.lng]).setIcon(icon);
		else {
			keep.draft = L.marker([draft.lat, draft.lng], { icon, draggable: true, autoPan: true, zIndexOffset: 1000 }).addTo(map.current);
			keep.draft.on('dragend', event => {
				const { lat, lng } = event.target.getLatLng();
				on.current.onPick({ lat, lng });
			});
		}
	}, [draft]);

	useEffect(() => {
		const group = layers.current.road;
		group.clearLayers();
		if (!line) return;
		L.polyline(line.points, { className: `pl-road${line.straight ? ' is-straight' : ''}`, interactive: false }).addTo(group);
	}, [line]);

	/* A new destination: step back once to show the whole way there. */
	const roadTo = line?.to;
	useEffect(() => {
		if (roadTo && !follow && !draft) map.current.fitBounds(L.latLngBounds(line.points), { ...padOf(map.current), maxZoom: 16 });
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per destination, not on every refresh of the road
	}, [roadTo]);

	useEffect(() => {
		const keep = layers.current;
		if (!me) {
			keep.me.clearLayers();
			keep.dot = null;
			return;
		}
		const at = [me.lat, me.lng];
		if (keep.dot) {
			keep.dot.setLatLng(at);
			keep.ring.setLatLng(at).setRadius(me.accuracy);
		} else {
			keep.ring = L.circle(at, { radius: me.accuracy, className: 'pl-ring', interactive: false }).addTo(keep.me);
			keep.dot = L.marker(at, { icon: L.divIcon({ html: '<i></i>', className: 'pl-me', iconSize: [22, 22] }), interactive: false, keyboard: false, zIndexOffset: 900 }).addTo(keep.me);
		}
	}, [me]);

	useEffect(() => {
		if (!showAll) return undefined;
		// After the panel has folded away, so the whole map is used.
		const wait = setTimeout(() => {
			layers.current.touched = false;
			layers.current.fitAll(true);
		}, 120);
		return () => clearTimeout(wait);
	}, [showAll]);

	const lat = me?.lat;
	const lng = me?.lng;
	const followed = useRef(false);
	useEffect(() => {
		if (!follow || lat === undefined) {
			followed.current = false;
			return;
		}
		layers.current.touched = true;
		const m = map.current;
		// Comes closer once; after that the zoom is his, and the map only keeps up with him.
		glide(m, { lat, lng }, followed.current ? m.getZoom() : Math.max(m.getZoom(), 15));
		followed.current = true;
	}, [follow, lat, lng]);

	useEffect(() => {
		if (!focus) return;
		layers.current.touched = true;
		const m = map.current;
		glide(m, focus, Math.max(m.getZoom(), 16));
	}, [focus]);

	/* Closed by a touch anywhere else. Not by losing focus: an iPhone takes the focus away before the tap lands, so no choice was ever made. */
	useEffect(() => {
		if (!choosing) return undefined;
		const away = event => (event.key ? event.key === 'Escape' : !looks.current.contains(event.target)) && setChoosing(false);
		document.addEventListener('pointerdown', away, true);
		document.addEventListener('keydown', away);
		return () => {
			document.removeEventListener('pointerdown', away, true);
			document.removeEventListener('keydown', away);
		};
	}, [choosing]);

	return (
		<div className={`pl-map is-${look}`} role="region" aria-label={t.map}>
			<div ref={boxRef} className="pl-map__box" dir="ltr" />
			<div className="pl-map__tools">
				<div className="pl-looks" ref={looks}>
					<button type="button" title={t.mapStyle} aria-label={t.mapStyle} aria-expanded={choosing} onClick={() => setChoosing(!choosing)}><Layers /></button>
					{choosing ? (
						<div>
							{Object.keys(STYLES).map(id => (
								<button key={id} type="button" aria-pressed={look === id} onClick={() => { onLook(id); setChoosing(false); }}>{t.styles[id]}</button>
							))}
						</div>
					) : null}
				</div>
				<button type="button" title={t.center} aria-label={t.center} aria-pressed={follow} aria-busy={status === 'finding'} onClick={onLocate}>{status === 'finding' ? <LoaderCircle className="animate-spin" /> : <LocateFixed />}</button>
				<span>
					<button type="button" title={t.zoomIn} aria-label={t.zoomIn} onClick={() => zoom.current.by(1)}><Plus /></button>
					<button type="button" title={t.zoomOut} aria-label={t.zoomOut} onClick={() => zoom.current.by(-1)}><Minus /></button>
				</span>
			</div>
			<div ref={glyphs} hidden>
				{Object.entries(ICONS).map(([id, Icon]) => <span key={id} data-icon={id}><Icon /></span>)}
			</div>
		</div>
	);
}
