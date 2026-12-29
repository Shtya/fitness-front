'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLocale } from 'next-intl';
import toast from 'react-hot-toast';
import { ChevronUp, LoaderCircle, MapPin, PanelRightClose, PanelRightOpen, Play, Plus, Route, Ruler, ScanEye, Square, Star, X } from 'lucide-react';
import api from '@/utils/axios';
import { COPY } from './copy';
import MapSearch from './MapSearch';
import PlaceForm from './PlaceForm';
import { NextStop, PlaceRow, TripRows } from './PlaceRows';
import WayCard, { TurnBanner } from './WayCard';
import { LOOKS } from './map-styles';
import { metroBetween, rideTrack, STATIONS, stationName } from './metro';
import { closeUpUrl, distanceText, durationText, linkIn, metersBetween, moved, nameIn, parsePoint, plusCodeIn, plusCodePoint, roadThrough, searchMap, sizeText, tripOf } from './places-lib';
import useLines from './use-lines';
import usePlan from './use-plan';
import useStored from './use-stored';
import useTracking from './use-tracking';
import useWay from './use-way';
import { restOf } from './way';
import './places.css';

// The map needs a window, so the map never renders on the server.
const PlacesMap = dynamic(() => import('./PlacesMap'), { ssr: false, loading: () => <div className="pl-map" /> });

const ROAD_EVERY_MS = 20000;
const ROAD_EVERY_M = 150;
const NONE = [];
/** The same phones and small tablets as in places.css, where the panel is a sheet over the map. */
const PHONE = '(max-width: 600px), (max-width: 860px) and (min-height: 501px)';
const CAIRO = { lat: 30.0444, lng: 31.2357 };

export default function PlacesPage() {
	const locale = useLocale();
	const rtl = locale === 'ar';
	const t = rtl ? COPY.ar : COPY.en;

	const [places, setPlaces] = useState(null);
	const [failed, setFailed] = useState(''); // '' | 'network' | 'old': a server from before this page
	const [busy, setBusy] = useState(false);
	const [openId, setOpenId] = useState(null);
	const [draft, setDraft] = useState(null); // the pin being placed; `editing` once its form is open
	const [focus, setFocus] = useState(null);
	const [follow, setFollow] = useState(true); // opens on him, as soon as the phone says where he is
	const [road, setRoad] = useState(null); // { to, from, at, meters, minutes, line }
	const [chosen, setLook] = useStored('my-map-style', 'streets');
	const look = LOOKS.includes(chosen) ? chosen : 'satellite'; // an older choice that is gone was a satellite one
	const [metro, setMetro] = useStored('my-map-metro', false);
	const [closeUp, setCloseUp] = useState(null); // the point shown in Google's sharp pictures
	const shut = useRef(0); // when a touch closed a popup: the same touch must not mark a spot too
	const [typed, setTyped] = useState(false);
	const [closed, setClosed] = useStored('my-map-panel-closed', false);
	const [tab, setTab] = useStored('my-map-tab', 'places');
	const [pickingMe, setPickingMe] = useState(false);
	const [quiet, setQuiet] = useStored('my-map-location-quiet', false); // he closed the message about his location
	const [back, setBack] = useStored('my-map-return', false);
	const [onlyStars, setOnlyStars] = useState(false);
	const { on: tracking, status, me, start, stop, place: placeMe } = useTracking();
	const nav = useWay({ me, locale, t });
	const { way } = nav;
	const panel = useRef(null);
	const viewRef = useRef(() => ({ ...CAIRO, zoom: 11 }));

	const load = useCallback(async () => {
		setFailed('');
		try {
			setPlaces((await api.get('/map-places')).data);
		} catch (err) {
			await new Promise(done => setTimeout(done, 500)); // a retry that fails at once still shows it tried
			setFailed(err?.response?.status === 404 ? 'old' : 'network');
		}
	}, []);
	useEffect(() => void load(), [load]);
	/* A phone opens on the map itself, until he chooses otherwise. */
	useEffect(() => {
		if (localStorage.getItem('my-map-panel-closed') === null && window.matchMedia(PHONE).matches) setClosed(true);
	}, [setClosed]);

	const all = places || NONE;
	const stops = useMemo(() => tripOf(all), [all]);
	const plan = usePlan(stops, back);
	const { lines, join, drop: dropLine, clear: clearLines } = useLines(all);
	const [measuring, setMeasuring] = useState(false);
	const [fromId, setFromId] = useState(null);
	const [showAll, setShowAll] = useState(0); // counts up each time every place should come into view
	const from = measuring ? all.find(p => p.id === fromId) : null;
	const left = stops.filter(p => !p.doneAt);
	const target = left[0] || null;

	/* The road is asked for again only after real movement, or for a new destination. */
	const asking = useRef(''); // one request at a time: positions arrive faster than a slow network answers
	const roadRef = useRef(null);
	roadRef.current = road;
	const targetKey = target ? `${target.id}:${target.lat}:${target.lng}` : '';
	useEffect(() => {
		if (!me || !target) {
			asking.current = '';
			setRoad(null);
			return;
		}
		if (asking.current === targetKey) return;
		const last = roadRef.current;
		const same = last?.to === targetKey;
		if (same && (Date.now() - last.at < ROAD_EVERY_MS || metersBetween(last.from, me) < ROAD_EVERY_M)) return;
		asking.current = targetKey;
		roadThrough([me, target])
			.catch(() => ({ line: null }))
			.then(result => {
				if (asking.current !== targetKey) return; // the destination changed meanwhile
				asking.current = '';
				setRoad({ ...result, to: targetKey, from: me, at: Date.now() });
			});
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `target` is a new object on every list change
	}, [me, targetKey]);
	const goodRoad = road?.to === targetKey && road.line ? road : null;
	const line = useMemo(() => {
		if (goodRoad) return { points: goodRoad.line, to: goodRoad.to };
		if (me && target) return { points: [[me.lat, me.lng], [target.lat, target.lng]], straight: true };
		return null;
	}, [goodRoad, me, target]);

	/** Runs one change at a time and says so when it did not go through. */
	const change = async work => {
		if (busy) return false;
		setBusy(true);
		try {
			await work();
			return true;
		} catch (err) {
			const reason = err?.response?.data?.message;
			if (err?.response?.status === 400 && /icon must be/.test(String(reason))) toast.error(t.iconServer, { duration: 6000 });
			else if (failed === 'old') toast.error(t.oldServer, { duration: 8000 });
			else toast.error(typeof reason === 'string' && !rtl ? reason : t.failed);
			return false;
		} finally {
			setBusy(false);
		}
	};
	const put = place => setPlaces(list => (list.some(p => p.id === place.id) ? list.map(p => (p.id === place.id ? place : p)) : [place, ...list]));
	const setTrip = ids => change(async () => setPlaces((await api.put('/map-places/trip', { ids })).data));
	const tripIds = stops.map(p => p.id);
	const setDone = (place, done) => change(async () => put((await api.put(`/map-places/${place.id}/done`, { done })).data));

	/* With somewhere to go, the map shows the whole way; otherwise it stays on him. */
	/** Where a search looks first: the map on screen, or the middle of his places when that is half the country. */
	const around = () => {
		const view = viewRef.current();
		if (view.zoom >= 10) return view;
		const spread = place => all.reduce((sum, other) => sum + metersBetween(place, other), 0);
		return [...all].sort((a, b) => spread(a) - spread(b))[0] || me || view;
	};
	const locateMe = () => {
		setQuiet(false);
		setFollow(true);
		if (me) setFocus({ lat: me.lat, lng: me.lng });
		start();
	};
	const stopTracking = () => {
		setFollow(false);
		stop();
	};
	const setMe = point => {
		placeMe({ lat: point.lat, lng: point.lng });
		setPickingMe(false);
	};
	const track = () => {
		setQuiet(false);
		setFollow(!target);
		start();
	};
	const measure = next => {
		if (next && all.length < 2) {
			toast(t.measureNone);
			return;
		}
		setMeasuring(next);
		setPickingMe(false);
		if (next) setTab('lines');
		setFromId(null);
		if (!next) return;
		nav.close();
		setDraft(null);
		setFollow(false);
		setShowAll(n => n + 1);
		if (window.matchMedia(PHONE).matches) setClosed(true); // a phone needs the whole map for this
	};
	useEffect(() => {
		if (!measuring) return undefined;
		const leave = event => event.key === 'Escape' && setMeasuring(false);
		window.addEventListener('keydown', leave);
		return () => window.removeEventListener('keydown', leave);
	}, [measuring]);
	/** Each place tapped is joined to the one before it; tapping the same one again lets go of it. */
	const measureTo = id => {
		if (from && id !== fromId) join(fromId, [id]);
		setFromId(from && id === fromId ? null : id);
	};
	const star = place => change(async () => put((await api.patch(`/map-places/${place.id}`, { favorite: !place.favorite })).data));
	const open = id => {
		setOpenId(id);
		const place = all.find(p => p.id === id);
		if (!place) return;
		setClosed(false);
		setTab('places');
		if (!place.favorite) setOnlyStars(false);
		setFollow(false);
		setFocus({ lat: place.lat, lng: place.lng });
		if (!draft?.editing) {
			setDraft(null);
			requestAnimationFrame(() => document.getElementById(`place-${id}`)?.scrollIntoView({ block: 'nearest' }));
		}
	};
	/** With anything open, a touch on the map only closes it. A spot is marked when nothing is in the way. */
	const pick = ({ dragged, ...point }) => {
		const phone = window.matchMedia(PHONE).matches;
		if (dragged) setDraft(prev => prev && { ...prev, ...point });
		else if (Date.now() - shut.current < 900) shut.current = 0;
		else if (pickingMe) setMe(point);
		else if (measuring || way) return;
		else if (draft?.editing) {
			if (!phone) setDraft({ ...draft, ...point });
			else if (typed) toast(t.unsaved);
			else closeForm();
		} else if (phone && !closed) setClosed(true);
		else if (draft) setDraft(null);
		else setDraft({ icon: 'pin', color: 'blue', ...point });
	};
	const openWay = to => {
		setMeasuring(false);
		setPickingMe(false);
		setDraft(null);
		setFollow(false);
		if (window.matchMedia(PHONE).matches) setClosed(true);
		nav.open({ from: null, to: { key: to.id ? `p:${to.id}` : to.key, name: to.name, lat: to.lat, lng: to.lng } });
	};
	const planWay = () => {
		if (way) nav.close();
		else if (draft || target || all.length) openWay(draft || target || all.find(p => p.id === openId) || all[0]);
		else toast(t.wayPick);
	};
	const goWay = () => {
		if (!me) start();
		setFollow(true);
		nav.go();
	};
	const tapStation = id => {
		const s = STATIONS[id];
		const point = { key: `s:${id}`, name: t.station(stationName(id, locale)), lat: s.lat, lng: s.lng };
		if (Date.now() - shut.current < 900) shut.current = 0;
		else if (pickingMe) setMe(point);
		else if (way) !nav.going && nav.open({ to: point });
		else if (!measuring && !draft?.editing) setDraft({ icon: 'station', color: 'blue', ...point });
	};
	/** A search result: go there and mark it; saving stays his choice. */
	const show = item => {
		nav.close();
		setMeasuring(false);
		setPickingMe(false);
		setFollow(false);
		setFocus({ lat: item.lat, lng: item.lng });
		setDraft({ icon: item.icon || 'pin', color: 'blue', name: item.name, lat: item.lat, lng: item.lng });
	};
	const pinTapped = id => {
		if (pickingMe) setMe(all.find(p => p.id === id));
		else if (measuring) measureTo(id);
		else if (way) {
			const p = all.find(x => x.id === id);
			if (!nav.going) nav.open({ to: { key: `p:${id}`, name: p.name, lat: p.lat, lng: p.lng } });
		}
		else open(id);
	};
	const openForm = ({ key, ...start }) => {
		nav.close();
		setTyped(false);
		setMeasuring(false);
		setDraft({ icon: 'pin', color: 'blue', ...start, editing: true });
		setClosed(false);
		setFollow(false);
		setFocus({ lat: start.lat, lng: start.lng });
		panel.current?.scrollTo({ top: 0 });
	};
	const closeForm = () => setDraft(null);

	const save = async values => {
		const { id } = draft;
		const ok = await change(async () => {
			const { data } = id ? await api.patch(`/map-places/${id}`, values) : await api.post('/map-places', values);
			put(data);
			setOpenId(data.id);
		});
		if (!ok) return;
		setDraft(null);
		setTab('places');
	};
	const remove = place => change(async () => {
		await api.delete(`/map-places/${place.id}`);
		setPlaces(list => list.filter(p => p.id !== place.id));
		setOpenId(null);
	});

	/** The point in a pasted link, plus code or coordinates. False when none can be read. */
	const locate = async query => {
		const link = linkIn(query);
		let point = parsePoint(query);
		let name = nameIn(query, [link]);
		try {
			if (!point && link) {
				const { urls } = (await api.post('/map-places/expand', { url: link })).data;
				point = [...urls].reverse().map(parsePoint).find(Boolean);
				name = name || nameIn('', urls);
				if (!point && name) {
					const code = plusCodeIn(name);
					point = code ? await codePoint(code) : (await searchMap(name, around(), locale))[0];
				}
			} else if (!point) {
				point = await codePoint(plusCodeIn(query));
				name = '';
			}
		} catch {
			point = null;
		}
		if (!point) return false;
		show({ ...point, name });
		return true;
	};
	/** A short plus code only means something near the area written beside it. */
	const codePoint = async ({ code, area }) => {
		const near = area && code.indexOf('+') < 8 ? (await searchMap(area, around(), locale))[0] : null;
		return plusCodePoint(code, near || around());
	};

	const stars = all.filter(p => p.favorite);
	const ordered = [...stars, ...all.filter(p => !p.favorite)];
	const shown = onlyStars ? stars : ordered;
	const device = typeof navigator === 'undefined' ? '' : /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPad/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'iphone' : '';
	const noFix = device ? t.noFix : t.noFixPc;
	const denied = { iphone: t.deniedIphone, android: t.deniedAndroid }[device] || t.denied;
	const addHere = () => {
		const { lat, lng } = me || viewRef.current();
		openForm({ lat, lng });
	};

	const wayStart = way && (way.from || me);
	const trip = useMemo(() => (way?.mode === 'metro' && wayStart ? metroBetween(wayStart, way.to) : null), [way, wayStart]);
	/** What the directions draw: the road still ahead of him, or the metro ride with the walk at each end. */
	const wayShape = useMemo(() => {
		if (!way) return null;
		if (way.mode === 'metro') {
			if (!trip || !wayStart) return null;
			const near = id => [STATIONS[id].lng, STATIONS[id].lat];
			return {
				key: `${way.to.lat},${way.to.lng},${trip.access.id},metro`,
				parts: [
					{ points: [[wayStart.lng, wayStart.lat], near(trip.access.id)], color: '#475569', straight: true },
					...trip.rides.map(ride => ({ points: rideTrack(ride), color: ride.line.color })),
					{ points: [near(trip.leave.id), [way.to.lng, way.to.lat]], color: '#475569', straight: true },
				],
			};
		}
		if (!nav.route) return null;
		const { line: whole } = nav.route;
		const rest = nav.spot ? restOf(nav.route, nav.spot.at) : whole;
		return { key: `${way.to.lat},${way.to.lng},${whole[0].lat},${whole[0].lng},${way.mode}`, parts: [{ points: rest.map(p => [p.lng, p.lat]), color: '#2563eb' }] };
	}, [way, wayStart, trip, nav.route, nav.spot]);

	return (
		<div className={`pl${way ? ' is-way' : ''}${nav.going ? ' is-going' : ''}${closed ? ' is-closed' : ''}${draft?.editing ? ' is-editing' : ''}`} dir={rtl ? 'rtl' : 'ltr'}>
			<div className="pl-stage">
				<PlacesMap
					viewRef={viewRef}
					shut={shut}
					metro={metro || way?.mode === 'metro'}
					onMetro={setMetro}
					onStation={tapStation}
					onCloseUp={setCloseUp}
					way={wayShape}
					spot={nav.spot}
					locale={locale}
					showAll={showAll}
					status={status}
					onLocate={locateMe}
					fromId={from?.id}
					lines={way ? NONE : lines}
					onDropLine={dropLine}
					look={look}
					onLook={setLook}
					plan={way ? null : plan}
					places={all}
					stops={stops}
					openId={openId}
					targetId={target?.id}
					draft={draft}
					me={me}
					line={way ? null : line}
					follow={follow}
					focus={focus}
					onFollow={setFollow}
					onPick={pick}
					onOpen={pinTapped}
					t={t}
				/>
				<div className="pl-bar">
					<MapSearch shut={shut} view={around} me={me} locale={locale} onPick={show} onLocate={locate} t={t} />
					<button type="button" className="pl-icon is-add" title={t.add} aria-label={t.add} onClick={addHere}><Plus /></button>
					<button type="button" className="pl-icon" aria-expanded={!closed} title={closed ? t.openPanel : t.closePanel} aria-label={closed ? t.openPanel : t.closePanel} onClick={() => setClosed(!closed)}><ChevronUp /></button>
				</div>
				<div className="pl-over">
					<div className="pl-over__row">
						{closed ? <button type="button" className="pl-over__panel" onClick={() => setClosed(false)}><PanelRightOpen />{t.openPanel}</button> : null}
						<button type="button" aria-pressed={measuring} title={t.measure} aria-label={t.measure} onClick={() => measure(!measuring)}><Ruler /><span>{t.measure}</span></button>
						<button type="button" aria-pressed={Boolean(way)} title={t.way} aria-label={t.way} onClick={planWay}><Route /><span>{t.way}</span></button>
						<button type="button" className={`pl-track is-${status}`} aria-pressed={tracking || status === 'manual'} title={tracking || status === 'manual' ? t.trackOff : t.trackOn} aria-label={tracking || status === 'manual' ? t.trackOff : t.trackOn} onClick={tracking || status === 'manual' ? stopTracking : locateMe}>{status === 'finding' ? <LoaderCircle className="animate-spin" /> : tracking || status === 'manual' ? <Square /> : <Play />}</button>
					</div>
					{status === 'on' || status === 'manual' ? (
						<p className="pl-chip" role="status"><i className={`is-${status}`} aria-hidden />{status === 'manual' ? t.manual : me.accuracy > 100 ? t.weak(me.accuracy) : t.tracking}<button type="button" onClick={stopTracking}>{status === 'manual' ? t.cancel : t.trackOff}</button></p>
					) : status === 'finding' ? <p className="pl-chip" role="status"><i aria-hidden />{t.finding}</p> : (status === 'denied' || status === 'nofix') && !quiet && !pickingMe ? (
						<div className="pl-notice" role="alert">
							<p>{status === 'denied' ? denied : noFix}</p>
							<button type="button" className="pl-btn is-main" onClick={locateMe}>{t.retry}</button>
							<button type="button" className="pl-btn" onClick={() => { setMeasuring(false); setDraft(null); setPickingMe(true); }}>{t.pickMe}</button>
							<button type="button" className="pl-btn" onClick={() => setQuiet(true)}>{t.hide}</button>
						</div>
					) : null}
				</div>
				{pickingMe ? <div className="pl-here pl-measure"><p role="status">{t.pickMeHow}</p><button type="button" className="pl-btn" onClick={() => setPickingMe(false)}>{t.cancel}</button></div> : null}
				{measuring ? (
					<div className="pl-here pl-measure">
						<p role="status">{from ? t.measureNext(from.name) : t.measureFirst}</p>
						{from ? <button type="button" className="pl-btn is-soft" onClick={() => { join(from.id, all.map(p => p.id)); setFromId(null); }}>{t.toAll}</button> : null}
						{from ? <button type="button" className="pl-btn" onClick={() => setFromId(null)}>{t.otherStart}</button> : null}
						<button type="button" className="pl-btn is-main" onClick={() => measure(false)}>{t.measureDone}</button>
					</div>
				) : null}
				{way && nav.going ? <TurnBanner nav={nav} t={t} /> : null}
				{way ? <WayCard nav={nav} trip={trip} places={all} me={me} status={status} onLocate={locateMe} onGo={goWay} locale={locale} t={t} /> : null}
				{closeUp ? (
					<div className="pl-closeup" role="dialog" aria-label={t.closeUp}>
						<iframe title={t.closeUp} src={closeUpUrl(closeUp, locale)} allowFullScreen />
						<button type="button" className="pl-btn is-main" autoFocus onClick={() => setCloseUp(null)}><X />{t.closeUpBack}</button>
					</div>
				) : null}
				{draft && !draft.editing ? (
					<div className="pl-here pl-measure">
						{draft.name ? <p dir="auto">{draft.name}</p> : null}
						<button type="button" className="pl-btn is-main" onClick={() => openForm(draft)}><MapPin />{t.here}</button>
						<button type="button" className="pl-icon" title={t.way} aria-label={t.way} onClick={() => openWay(draft)}><Route /></button>
						<button type="button" className="pl-icon" title={t.closeUp} aria-label={t.closeUp} onClick={() => setCloseUp(draft)}><ScanEye /></button>
						<button type="button" className="pl-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setDraft(null)}><X /></button>
					</div>
				) : null}
			</div>

			<aside className="pl-side">
				{draft?.editing ? (
					<div className="pl-body nice-scroll">{failed === 'old' ? <p className="pl-warn" role="alert">{t.oldServer}</p> : null}<PlaceForm key={draft.id || 'new'} draft={draft} onDraft={next => setDraft(prev => ({ ...prev, ...next }))} onSave={save} onTouched={setTyped} onCancel={closeForm} busy={busy} t={t} /></div>
				) : (
					<>
						<div className="pl-top">
							<header className="pl-head">
								<h1>{t.title}</h1>
								<button type="button" className="pl-text pl-close" aria-expanded={!closed} aria-label={closed ? t.openPanel : t.closePanel} onClick={() => setClosed(!closed)}><PanelRightClose />{t.closeShort}</button>
							</header>
							<div className="pl-tabs" role="tablist" aria-label={t.title}>
								{[['places', all.length], ['trip', stops.length], ['lines', lines.length]].map(([id, count]) => (
									<button key={id} type="button" role="tab" id={`pl-tab-${id}`} aria-controls="pl-panel" aria-selected={tab === id} onClick={() => { setTab(id); setClosed(false); }}>{t.tabs[id]}{count ? <small>{count}</small> : null}</button>
								))}
							</div>
						</div>
						<div className="pl-body nice-scroll" ref={panel} role="tabpanel" id="pl-panel" aria-labelledby={`pl-tab-${tab}`}>
							<p className="pl-hint">{t.tabHint[tab]}</p>
							{failed ? (
								<div className="pl-blank" role="alert"><p>{failed === 'old' ? t.oldServer : t.loadFailed}</p><button type="button" className="pl-btn" onClick={load}>{t.retry}</button></div>
							) : !places ? (
								<div className="pl-blank" role="status" aria-label={t.loading}><LoaderCircle className="animate-spin" /></div>
							) : tab === 'trip' ? (
								<>
									{target ? <NextStop key={target.id} stop={target} after={left[1]} me={me} road={goodRoad} status={status} busy={busy} onWay={openWay} onTrack={track} onDone={() => setDone(target, true)} t={t} /> : null}
									{stops.length ? (
										<section>
											<div className="pl-sub"><h2>{t.trip}{target ? null : <small>{t.tripDone}</small>}</h2><button type="button" className="pl-text" disabled={busy} onClick={() => setTrip([])}>{t.clearTrip}</button></div>
											{stops.length > 1 ? (
												<div className="pl-plan-box">
													<p aria-live="polite">{t.plan} {plan ? <b>{distanceText(plan.meters, t)}</b> : <LoaderCircle className="animate-spin" />}</p>
													{plan ? <p className="pl-hint">{plan.straight ? t.planStraight : `${durationText(plan.minutes, t)} ${t.planCar}`}</p> : null}
													<label><input type="checkbox" checked={back} onChange={e => setBack(e.target.checked)} />{t.back}</label>
												</div>
											) : <p className="pl-hint">{t.planOne}</p>}
											<TripRows plan={plan} back={back} stops={stops} targetId={target?.id} busy={busy} onOpen={open} onMove={(id, step) => setTrip(moved(tripIds, id, step))} onDrop={id => setTrip(tripIds.filter(x => x !== id))} onDone={stop => setDone(stop, !stop.doneAt)} t={t} />
										</section>
									) : <div className="pl-blank"><p>{t.tripNothing}</p></div>}
								</>
							) : tab === 'lines' ? (
								<>
									<button type="button" className="pl-btn is-soft pl-wide" onClick={() => measure(!measuring)}><Ruler />{measuring ? t.measureDone : t.measure}</button>
									{lines.length ? (
										<>
											<ul className="pl-lines">
												{lines.map(line => (
													<li key={line.id}>
														<span><b>{t.lineTo(line.a.name, line.b.name)}</b><small>{line.size ? sizeText(line.size, t) : '…'}</small></span>
														<button type="button" className="pl-icon" title={t.dropLine} aria-label={`${t.dropLine}: ${t.lineTo(line.a.name, line.b.name)}`} onClick={() => dropLine(line.id)}><X /></button>
													</li>
												))}
											</ul>
											<div className="pl-sub"><p className="pl-hint">{t.linesNote}</p><button type="button" className="pl-text" onClick={clearLines}>{t.clearLines}</button></div>
										</>
									) : <div className="pl-blank"><p>{t.linesEmpty}</p></div>}
								</>
							) : (
								<>
									<button type="button" className="pl-btn is-soft pl-wide is-add" onClick={addHere}><Plus />{t.add}</button>
									{all.length ? (
										<div className="pl-pick">
											<button type="button" aria-pressed={!onlyStars} onClick={() => setOnlyStars(false)}>{t.showAll}</button>
											<button type="button" aria-pressed={onlyStars} onClick={() => setOnlyStars(true)}><Star />{t.favorites}</button>
										</div>
									) : null}
									{shown.length ? (
										<ul className="pl-list">
											{shown.map(place => (
												<PlaceRow onStar={star} onWay={openWay} onCloseUp={setCloseUp} key={place.id} place={place} open={openId === place.id} me={me} busy={busy} onOpen={open} onTrip={p => setTrip(p.tripOrder === null ? [...tripIds, p.id] : tripIds.filter(id => id !== p.id))} onEdit={openForm} onRemove={remove} t={t} />
											))}
										</ul>
									) : onlyStars ? <p className="pl-hint">{t.noFavorites}</p> : (
										<div className="pl-blank"><b>{t.empty}</b><p>{t.emptyHow}</p></div>
									)}
								</>
							)}
						</div>
					</>
				)}
			</aside>
		</div>
	);
}
