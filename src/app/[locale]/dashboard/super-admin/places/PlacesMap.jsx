'use client';

import { useEffect, useRef, useState } from 'react';
import { LngLatBounds, Map as GlMap, Marker, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Layers, LoaderCircle, LocateFixed, Minus, Plus, ScanEye, TramFront } from 'lucide-react';
import { ICONS } from './place-icons';
import { dress, line as path, metroLines, metroStops, pour, ring, set } from './map-layers';
import { LOOKS, styleFor } from './map-styles';
import { labelSpots, sizeText } from './places-lib';

setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

const CAIRO = [31.2357, 30.0444];
const at = p => [p.lng, p.lat];
const swap = points => points.map(([lat, lng]) => [lng, lat]);
const boundsOf = points => points.reduce((box, p) => box.extend(p), new LngLatBounds());
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark = () => document.documentElement.classList.contains('dark') || document.documentElement.dataset.themeMode === 'dark';

/** How much of the map's bottom the phone's sheet, bar or directions card cover. On a computer they are beside it or above. */
function covered(m) {
	const page = m.getContainer().closest('.pl');
	const side = page.querySelector('.pl-side');
	if (getComputedStyle(side).position !== 'absolute') return 0;
	const card = page.querySelector('.pl-way');
	if (card) return card.offsetHeight + 16;
	return 70 + (page.matches('.is-closed') ? 0 : side.offsetHeight);
}
/** Keeps pins out from under the search and the buttons, and never asks for more room than there is. */
function padOf(m) {
	const { clientWidth: w, clientHeight: h } = m.getContainer();
	const low = covered(m);
	const side = w < 600 ? 58 : 76;
	const top = Math.min(low ? 100 : 150, h * 0.25);
	return { top, bottom: Math.min(low + 34, h - top - 60), left: side, right: side };
}
/** Glides to a point and leaves it in the middle of what can be seen. */
function glide(m, point, zoom, more) {
	const options = { center: at(point), zoom, offset: [0, -covered(m) / 2], ...more };
	const near = Math.abs(zoom - m.getZoom()) < 2 && m.getBounds().contains(at(point));
	m[near || more ? 'easeTo' : 'flyTo']({ ...options, duration: calm() ? 0 : near || more ? 800 : 1300 });
}

/** A press that did not move: dragging the map by a pin is not a tap on it. */
function onTap(box, work) {
	let from = null;
	box.addEventListener('pointerdown', event => {
		from = [event.clientX, event.clientY];
	});
	box.addEventListener('click', event => {
		event.stopPropagation();
		if (!event.detail || !from || Math.hypot(event.clientX - from[0], event.clientY - from[1]) < 8) work();
	});
}

/** Built from nodes, not an HTML string, so a place name can never become markup. */
function pin({ glyph, color, label, badge, state = '' }) {
	const box = document.createElement(label ? 'button' : 'div');
	if (label) {
		box.type = 'button';
		box.title = label;
	}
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
	return box;
}

function lineLabel(text, action, onDrop) {
	const box = document.createElement('div');
	box.className = 'pl-size';
	box.appendChild(document.createElement('span')).textContent = text;
	const drop = box.appendChild(document.createElement('button'));
	drop.type = 'button';
	drop.title = action;
	drop.setAttribute('aria-label', action);
	drop.textContent = '×';
	box.addEventListener('click', event => event.stopPropagation());
	drop.addEventListener('click', onDrop);
	return box;
}

export default function PlacesMap({ shut, showAll, viewRef, status, onLocate, fromId, lines, onDropLine, look, onLook, metro, onMetro, onStation, onCloseUp, way, spot, plan, places, stops, openId, targetId, draft, me, line, follow, focus, onFollow, onPick, onOpen, locale, t }) {
	const boxRef = useRef(null);
	const glyphs = useRef(null);
	const map = useRef(null);
	const keep = useRef({ data: {}, pins: [], labels: [] });
	const on = useRef({});
	const looks = useRef(null);
	const [choosing, setChoosing] = useState(false);
	const [turned, setTurned] = useState(0);
	const [dark, setDark] = useState(isDark);
	const [broken, setBroken] = useState(false);
	on.current = { onFollow, onPick, onOpen, onDropLine, onStation };

	const lay = (id, data) => {
		keep.current.data[id] = data;
		map.current?.getSource(`my-${id}`)?.setData(data || set([]));
	};

	useEffect(() => {
		let m;
		try {
			m = new GlMap({ container: boxRef.current, center: CAIRO, zoom: 10, minZoom: 2, maxZoom: 20.5, maxPitch: 65, attributionControl: { compact: true }, style: { version: 8, sources: {}, layers: [] }, fadeDuration: 150 });
		} catch {
			setBroken(true); // no WebGL here
			return undefined;
		}
		const k = keep.current;
		map.current = m;
		m.on('error', () => {}); // a missing tile is not worth a console line each
		m.on('style.load', () => pour(m, k.data));
		m.on('click', event => {
			const { x, y } = event.point;
			const stop = m.getLayer('my-stops') && m.queryRenderedFeatures([[x - 9, y - 9], [x + 9, y + 9]], { layers: ['my-stops'] })[0];
			if (stop) on.current.onStation(stop.properties.id);
			else on.current.onPick({ lat: event.lngLat.lat, lng: event.lngLat.wrap().lng });
		});
		// Two fingers zoom and turn; only one finger, or the mouse, takes the map away from him.
		m.on('dragstart', event => (event.originalEvent?.touches?.length || 0) < 2 && on.current.onFollow(false));
		m.on('rotate', () => setTurned(Math.round(m.getBearing())));
		m.on('pitch', () => setTurned(prev => prev || (m.getPitch() > 1 ? 0.1 : 0)));
		const far = () => boxRef.current?.classList.toggle('is-far', m.getZoom() < 9.5);
		m.on('zoom', far);
		viewRef.current = () => {
			const { clientWidth: w, clientHeight: h } = m.getContainer();
			const { lat, lng } = m.unproject([w / 2, (h - covered(m)) / 2]).wrap();
			return { lat, lng, zoom: m.getZoom() + 1 };
		};
		/* Until he moves the map himself, every place stays in view while the page settles into its size. */
		k.fitAll = smooth => {
			if (k.all?.length && !k.touched) m.fitBounds(boundsOf(k.all), { padding: padOf(m), maxZoom: 14, duration: smooth === true && !calm() ? 900 : 0 });
		};
		const touch = () => {
			k.touched = true;
		};
		const box = boxRef.current.parentElement;
		for (const event of ['pointerdown', 'wheel', 'keydown']) box.addEventListener(event, touch, { passive: true });
		const fingers = event => {
			k.fingers = event.touches.length;
		};
		for (const event of ['touchstart', 'touchend', 'touchcancel']) box.addEventListener(event, fingers, { passive: true });
		/* The credits are read first, then fold into their (i). */
		const fold = setTimeout(() => boxRef.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'), 5000);
		let settle = 0;
		const resize = new ResizeObserver(() => {
			m.resize();
			clearTimeout(settle);
			settle = setTimeout(k.fitAll, 90); // once, when the header or the panel has stopped moving
		});
		resize.observe(boxRef.current);
		const theme = new MutationObserver(() => setDark(isDark()));
		theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme-mode'] });
		return () => {
			resize.disconnect();
			theme.disconnect();
			clearTimeout(settle);
			clearTimeout(fold);
			for (const event of ['pointerdown', 'wheel', 'keydown']) box.removeEventListener(event, touch);
			for (const event of ['touchstart', 'touchend', 'touchcancel']) box.removeEventListener(event, fingers);
			m.remove();
			map.current = null;
			keep.current = { data: k.data, pins: [], labels: [] };
		};
	}, [viewRef]);

	useEffect(() => {
		let gone = false;
		styleFor(look, dark, locale).then(style => {
			if (!gone && map.current) map.current.setStyle(dress(style, keep.current.data), { diff: false });
		});
		return () => {
			gone = true;
		};
	}, [look, dark, locale]);

	useEffect(() => {
		lay('metro', metro ? metroLines() : null);
		lay('stops', metro ? metroStops(locale) : null);
	}, [metro, locale]);
	useEffect(() => lay('plan', plan && set([path(swap(plan.line), { straight: Boolean(plan.straight) })])), [plan]);
	useEffect(() => lay('road', line && set([path(swap(line.points), { straight: Boolean(line.straight) })])), [line]);
	useEffect(() => lay('ring', me?.accuracy ? set([ring(me)]) : null), [me]);
	useEffect(() => lay('way', way && set(way.parts.map(p => path(p.points, { color: p.color, straight: Boolean(p.straight) })))), [way]);

	const show = points => map.current?.fitBounds(boundsOf(points), { padding: padOf(map.current), maxZoom: 15, bearing: 0, pitch: 0, duration: calm() ? 0 : 900 });

	/* Directions asked for: the whole way first. After the card has its height, so nothing hides under it. */
	const wayKey = way?.key;
	useEffect(() => {
		if (!wayKey || spot) return undefined;
		const wait = setTimeout(() => {
			keep.current.touched = true;
			show(way.parts.flatMap(p => p.points));
		}, 60);
		return () => clearTimeout(wait);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per way
	}, [wayKey]);

	/* A changed trip is shown whole, but not on the first load and never while following him. */
	const planKey = plan?.key;
	const firstPlan = useRef(true);
	useEffect(() => {
		if (!planKey) return;
		if (!firstPlan.current && !follow && !draft) show(swap(plan.line));
		firstPlan.current = false;
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per trip
	}, [planKey]);

	useEffect(() => {
		const m = map.current;
		if (!m) return;
		const k = keep.current;
		k.pins.forEach(marker => marker.remove());
		k.pins = [];
		for (const place of places) {
			if (draft?.id === place.id) continue;
			const stop = stops.findIndex(p => p.id === place.id);
			const state = [place.id === fromId && 'is-from', place.favorite && 'is-favorite', place.doneAt && 'is-done', place.id === targetId && 'is-target', place.id === openId && 'is-open'].filter(Boolean).join(' ');
			const box = pin({ glyph: glyphs.current.querySelector(`[data-icon="${ICONS[place.icon] ? place.icon : 'pin'}"] svg`), color: place.color, label: place.name, badge: stop >= 0 ? String(stop + 1) : '', state });
			box.style.zIndex = place.id === openId || place.id === targetId ? 3 : place.favorite ? 2 : 1;
			onTap(box, () => on.current.onOpen(place.id));
			k.pins.push(new Marker({ element: box, anchor: 'bottom' }).setLngLat(at(place)).addTo(m));
		}
		const first = !k.all?.length;
		k.all = places.map(at);
		if (first) k.fitAll();
	}, [places, stops, openId, targetId, fromId, draft?.id]);

	/* Straight lines keep several distances readable; the number on them is the road. Labels are placed again when the view changes shape. */
	useEffect(() => {
		const m = map.current;
		if (!m) return undefined;
		const k = keep.current;
		lay('joins', lines.length ? set(lines.map(({ a, b }) => path([at(a), at(b)]))) : null);
		const clear = () => {
			k.labels.forEach(marker => marker.remove());
			k.labels = [];
		};
		const draw = () => {
			clear();
			if (!lines.length) return;
			const pins = places.map(p => ({ ...m.project(at(p)), hx: 30, hy: 24 })).map(p => ({ ...p, y: p.y - 10 }));
			const spots = labelSpots(lines.map(({ a, b }) => ({ a: m.project(at(a)), b: m.project(at(b)) })), pins, { x: 58, y: 12 });
			lines.forEach((item, i) => {
				const box = lineLabel(item.size ? sizeText(item.size, t) : '…', `${t.dropLine}: ${t.lineTo(item.a.name, item.b.name)}`, () => on.current.onDropLine(item.id));
				k.labels.push(new Marker({ element: box }).setLngLat(m.unproject([spots[i].x, spots[i].y])).addTo(m));
			});
		};
		draw();
		const events = ['zoomend', 'rotateend', 'pitchend', 'resize'];
		for (const event of events) m.on(event, draw);
		return () => {
			for (const event of events) m.off(event, draw);
			clear();
		};
	}, [lines, places, t]);

	useEffect(() => {
		const k = keep.current;
		k.draft?.remove();
		k.draft = null;
		if (!draft || !map.current) return;
		const box = pin({ glyph: glyphs.current.querySelector(`[data-icon="${draft.icon || 'pin'}"] svg`), color: draft.color || 'blue', state: 'is-draft' });
		box.style.zIndex = 5;
		box.addEventListener('click', event => event.stopPropagation());
		k.draft = new Marker({ element: box, anchor: 'bottom', draggable: true }).setLngLat(at(draft)).addTo(map.current);
		k.draft.on('dragend', () => {
			const { lat, lng } = k.draft.getLngLat();
			on.current.onPick({ lat, lng, dragged: true });
		});
	}, [draft]);

	/* A new destination: step back once to show the whole way there. */
	const roadTo = line?.to;
	useEffect(() => {
		if (roadTo && !follow && !draft && !way) show(swap(line.points));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per destination, not on every refresh of the road
	}, [roadTo]);

	const here = spot?.here || me;
	useEffect(() => {
		const k = keep.current;
		if (!here || !map.current) {
			k.dot?.remove();
			k.dot = null;
			return;
		}
		if (!k.dot) {
			const box = document.createElement('div');
			box.className = 'pl-me';
			box.appendChild(document.createElement('i'));
			box.style.zIndex = 4;
			k.dot = new Marker({ element: box, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(at(here)).addTo(map.current);
		}
		k.dot.setLngLat(at(here)).setRotation(spot?.heading || 0);
		k.dot.getElement().classList.toggle('is-going', Boolean(spot));
	}, [here, spot]);

	useEffect(() => {
		if (!showAll) return undefined;
		// After the panel has folded away, so the whole map is used.
		const wait = setTimeout(() => {
			keep.current.touched = false;
			keep.current.fitAll?.(true);
		}, 120);
		return () => clearTimeout(wait);
	}, [showAll]);

	const lat = me?.lat;
	const lng = me?.lng;
	const followed = useRef(false);
	useEffect(() => {
		const m = map.current;
		if (!follow || lat === undefined || !m) {
			followed.current = false;
			return;
		}
		if (keep.current.fingers) return; // his fingers are on it
		keep.current.touched = true;
		if (spot) {
			// On the road: the way ahead points up, and he sits low on the screen to see more of it.
			const room = m.getContainer().clientHeight - covered(m);
			const turn = ((spot.heading - m.getBearing() + 540) % 360) - 180;
			glide(m, spot.here, followed.current === 'way' ? m.getZoom() : 16.8, { bearing: m.getBearing() + turn, pitch: 50, offset: [0, room * 0.22 - covered(m) / 2] });
			followed.current = 'way';
			return;
		}
		if (way) return;
		// Comes closer once; after that the zoom is his, and the map only keeps up with him.
		glide(m, { lat, lng }, followed.current ? m.getZoom() : Math.max(m.getZoom(), 14));
		followed.current = true;
		// eslint-disable-next-line react-hooks/exhaustive-deps -- moves with him, not with the drawing of the way
	}, [follow, lat, lng, spot]);

	/* The drive is over: back to a flat map with north up. */
	const driving = Boolean(spot);
	useEffect(() => {
		if (!driving) return undefined;
		return () => map.current?.easeTo({ bearing: 0, pitch: 0, duration: calm() ? 0 : 700 });
	}, [driving]);

	useEffect(() => {
		if (!focus || !map.current) return;
		keep.current.touched = true;
		glide(map.current, focus, Math.max(map.current.getZoom(), 15));
	}, [focus]);

	/* Closed by a touch anywhere else, and that touch does nothing more. Not by losing focus: an iPhone takes the focus away before the tap lands. */
	useEffect(() => {
		if (!choosing) return undefined;
		const away = event => {
			if (event.key ? event.key !== 'Escape' : looks.current.contains(event.target)) return;
			if (!event.key) shut.current = Date.now();
			setChoosing(false);
		};
		document.addEventListener('pointerdown', away, true);
		document.addEventListener('keydown', away);
		return () => {
			document.removeEventListener('pointerdown', away, true);
			document.removeEventListener('keydown', away);
		};
	}, [choosing, shut]);

	const zoom = step => map.current?.easeTo({ zoom: map.current.getZoom() + step, duration: calm() ? 0 : 450 });
	return (
		<div className={`pl-map is-${look}`} role="region" aria-label={t.map}>
			<div ref={boxRef} className="pl-map__box" dir="ltr" />
			{broken ? <p className="pl-map__broken" role="alert">{t.noMap}</p> : null}
			<div className={`pl-map__tools${choosing ? ' is-choosing' : ''}`}>
				<div className="pl-looks" ref={looks}>
					<button type="button" title={t.mapStyle} aria-label={t.mapStyle} aria-expanded={choosing} onClick={() => setChoosing(!choosing)}><Layers /></button>
					{choosing ? (
						<div className="nice-scroll">
							{LOOKS.map(id => (
								<button key={id} type="button" aria-pressed={look === id} onClick={() => { onLook(id); setChoosing(false); }}>{t.styles[id]}</button>
							))}
							<button type="button" className="is-apart" onClick={() => { setChoosing(false); onCloseUp(viewRef.current()); }}><ScanEye />{t.closeUp}</button>
							<button type="button" className="is-apart" aria-pressed={metro} onClick={() => { onMetro(!metro); setChoosing(false); }}><TramFront />{t.metroLines}</button>
						</div>
					) : null}
				</div>
				<button type="button" title={t.center} aria-label={t.center} aria-pressed={follow} aria-busy={status === 'finding'} onClick={onLocate}>{status === 'finding' ? <LoaderCircle className="animate-spin" /> : <LocateFixed />}</button>
				{turned ? <button type="button" title={t.north} aria-label={t.north} onClick={() => { map.current.easeTo({ bearing: 0, pitch: 0, duration: calm() ? 0 : 500 }); setTurned(0); }}><Compass style={{ transform: `rotate(${-45 - turned}deg)` }} /></button> : null}
				<span>
					<button type="button" title={t.zoomIn} aria-label={t.zoomIn} onClick={() => zoom(1)}><Plus /></button>
					<button type="button" title={t.zoomOut} aria-label={t.zoomOut} onClick={() => zoom(-1)}><Minus /></button>
				</span>
			</div>
			<div ref={glyphs} hidden>
				{Object.entries(ICONS).map(([id, Icon]) => <span key={id} data-icon={id}><Icon /></span>)}
			</div>
		</div>
	);
}
