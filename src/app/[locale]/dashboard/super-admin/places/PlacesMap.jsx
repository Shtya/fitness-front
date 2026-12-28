'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, LocateFixed, Minus, PanelRightOpen, Plus } from 'lucide-react';
import { ICONS } from './place-icons';

const CAIRO = [30.0444, 31.2357];
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const BY_ESRI = 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> and contributors';
const BY_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
const esri = (layer, native) => [`${ESRI}/${layer}/MapServer/tile/{z}/{y}/{x}`, { maxNativeZoom: native, attribution: BY_ESRI }];
const STYLES = {
	streets: [['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: BY_OSM }]],
	detail: [esri('World_Street_Map', 18)],
	satellite: [esri('World_Imagery', 18)],
	hybrid: [esri('World_Imagery', 18), esri('Reference/World_Transportation', 18), esri('Reference/World_Boundaries_and_Places', 18)],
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

export default function PlacesMap({ look, onLook, panelClosed, onPanel, plan, places, stops, openId, targetId, draft, me, line, follow, focus, onFollow, onPick, onOpen, t }) {
	const boxRef = useRef(null);
	const glyphs = useRef(null);
	const map = useRef(null);
	const layers = useRef({});
	const on = useRef({});
	on.current = { onFollow, onPick, onOpen };

	useEffect(() => {
		const m = L.map(boxRef.current, { zoomControl: false, center: CAIRO, zoom: 11 });
		m.attributionControl.setPrefix(false);
		m.on('click', event => on.current.onPick({ lat: event.latlng.lat, lng: event.latlng.wrap().lng }));
		m.on('dragstart', () => on.current.onFollow(false));
		layers.current = { tiles: L.layerGroup().addTo(m), places: L.layerGroup().addTo(m), plan: L.layerGroup().addTo(m), road: L.layerGroup().addTo(m), me: L.layerGroup().addTo(m), draft: null, fitted: false };
		map.current = m;
		const resize = new ResizeObserver(() => m.invalidateSize({ pan: false }));
		resize.observe(boxRef.current);
		return () => {
			resize.disconnect();
			m.remove();
			map.current = null;
		};
	}, []);

	useEffect(() => {
		const group = layers.current.tiles;
		group.clearLayers();
		for (const [url, options] of STYLES[look] || STYLES.streets) L.tileLayer(url, { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', ...options }).addTo(group);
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
		if (!firstPlan.current && !follow && !draft) map.current.fitBounds(L.latLngBounds(plan.line), { padding: [45, 45], maxZoom: 16 });
		firstPlan.current = false;
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per trip
	}, [planKey]);

	useEffect(() => {
		const group = layers.current.places;
		group.clearLayers();
		for (const place of places) {
			if (draft?.id === place.id) continue;
			const stop = stops.findIndex(p => p.id === place.id);
			const state = [place.favorite && 'is-favorite', place.doneAt && 'is-done', place.id === targetId && 'is-target', place.id === openId && 'is-open'].filter(Boolean).join(' ');
			L.marker([place.lat, place.lng], {
				icon: pin({ glyph: glyphs.current.querySelector(`[data-icon="${place.icon}"] svg`), color: place.color, label: place.name, badge: stop >= 0 ? String(stop + 1) : '', state }),
				title: place.name,
				alt: place.name,
				zIndexOffset: place.id === openId || place.id === targetId ? 500 : place.favorite ? 250 : 0,
			}).on('click', () => on.current.onOpen(place.id)).addTo(group);
		}
		if (!layers.current.fitted && places.length) {
			layers.current.fitted = true;
			map.current.fitBounds(L.latLngBounds(places.map(p => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 15, animate: false });
		}
	}, [places, stops, openId, targetId, draft?.id]);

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
		if (roadTo && !follow && !draft) map.current.fitBounds(L.latLngBounds(line.points), { padding: [45, 45], maxZoom: 16 });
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

	const lat = me?.lat;
	const lng = me?.lng;
	useEffect(() => {
		if (follow && lat !== undefined) map.current.setView([lat, lng], Math.max(map.current.getZoom(), 15));
	}, [follow, lat, lng]);

	useEffect(() => {
		if (focus) map.current.setView([focus.lat, focus.lng], Math.max(map.current.getZoom(), 16));
	}, [focus]);

	return (
		<div className={`pl-map is-${look}`} role="region" aria-label={t.map}>
			<div ref={boxRef} className="pl-map__box" dir="ltr" />
			{panelClosed ? <button type="button" className="pl-map__panel" onClick={onPanel}><PanelRightOpen />{t.openPanel}</button> : null}
			<div className="pl-map__tools">
				<details className="pl-looks" onBlur={event => !event.currentTarget.contains(event.relatedTarget) && event.currentTarget.removeAttribute('open')} onKeyDown={event => event.key === 'Escape' && event.currentTarget.removeAttribute('open')}>
					<summary title={t.mapStyle} aria-label={t.mapStyle}><Layers /></summary>
					<div>
						{Object.keys(STYLES).map(id => (
							<button key={id} type="button" aria-pressed={look === id} onClick={event => { onLook(id); event.currentTarget.closest('details').removeAttribute('open'); }}>{t.styles[id]}</button>
						))}
					</div>
				</details>
				<button type="button" title={t.center} aria-label={t.center} aria-pressed={follow} onClick={() => onFollow(true)}><LocateFixed /></button>
				<span>
					<button type="button" title={t.zoomIn} aria-label={t.zoomIn} onClick={() => map.current.zoomIn()}><Plus /></button>
					<button type="button" title={t.zoomOut} aria-label={t.zoomOut} onClick={() => map.current.zoomOut()}><Minus /></button>
				</span>
			</div>
			<div ref={glyphs} hidden>
				{Object.entries(ICONS).map(([id, Icon]) => <span key={id} data-icon={id}><Icon /></span>)}
			</div>
		</div>
	);
}
