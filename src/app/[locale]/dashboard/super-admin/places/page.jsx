'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLocale } from 'next-intl';
import toast from 'react-hot-toast';
import { ChevronDown, LoaderCircle, MapPin, PanelRightClose, PersonStanding, Plus, Search, Star, X } from 'lucide-react';
import api from '@/utils/axios';
import { COPY } from './copy';
import PlaceForm from './PlaceForm';
import { NextStop, PlaceRow, TripRows } from './PlaceRows';
import { distanceText, durationText, linkIn, metersBetween, moved, nameIn, parsePoint, plusCodeIn, plusCodePoint, roadThrough, searchMap, tripOf } from './places-lib';
import usePlan from './use-plan';
import useStored from './use-stored';
import useTracking from './use-tracking';
import './places.css';

// Leaflet needs a window, so the map never renders on the server.
const PlacesMap = dynamic(() => import('./PlacesMap'), { ssr: false, loading: () => <div className="pl-map" /> });

const ROAD_EVERY_MS = 20000;
const ROAD_EVERY_M = 150;
const NONE = [];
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
	const [text, setText] = useState('');
	const [found, setFound] = useState(null); // { busy } | { error } | { items }
	const [focus, setFocus] = useState(null);
	const [follow, setFollow] = useState(false);
	const [road, setRoad] = useState(null); // { to, from, at, meters, minutes, line }
	const [look, setLook] = useStored('my-map-style', 'streets');
	const [closed, setClosed] = useStored('my-map-panel-closed', false);
	const [listOpen, setListOpen] = useStored('my-map-list-open', true);
	const [back, setBack] = useStored('my-map-return', false);
	const [onlyStars, setOnlyStars] = useState(false);
	const { on: tracking, status, me, start, stop, place: placeMe } = useTracking();
	const panel = useRef(null);
	const searchRun = useRef(0);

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

	const all = places || NONE;
	const stops = useMemo(() => tripOf(all), [all]);
	const plan = usePlan(stops, back);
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
			if (failed === 'old') toast.error(t.oldServer, { duration: 8000 });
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
	const track = () => {
		setFollow(!target);
		start();
	};
	const star = place => change(async () => put((await api.patch(`/map-places/${place.id}`, { favorite: !place.favorite })).data));
	const open = id => {
		setOpenId(id);
		const place = all.find(p => p.id === id);
		if (!place) return;
		setClosed(false);
		setListOpen(true);
		if (!place.favorite) setOnlyStars(false);
		setFollow(false);
		setFocus({ lat: place.lat, lng: place.lng });
		if (!draft?.editing) {
			setDraft(null);
			requestAnimationFrame(() => document.getElementById(`place-${id}`)?.scrollIntoView({ block: 'nearest' }));
		}
	};
	const pick = point => setDraft(prev => ({ icon: 'pin', color: 'blue', ...prev, ...point }));
	const openForm = start => {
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
		setText('');
		setFound(null);
	};
	const remove = place => change(async () => {
		await api.delete(`/map-places/${place.id}`);
		setPlaces(list => list.filter(p => p.id !== place.id));
		setOpenId(null);
	});

	/** Finds the point in a pasted link, plus code or coordinates and puts the pin there. False when it is just a name. */
	const locate = async query => {
		const code = plusCodeIn(query);
		const link = linkIn(query);
		let point = parsePoint(query);
		if (!point && !code && !link) return false;
		const run = (searchRun.current += 1);
		setFound({ busy: true, locating: true });
		let name = nameIn(query, [link]);
		try {
			if (!point && link) {
				const { urls } = (await api.post('/map-places/expand', { url: link })).data;
				point = [...urls].reverse().map(parsePoint).find(Boolean);
				name = name || nameIn('', urls);
				const inside = !point && urls.map(url => plusCodeIn(nameIn('', [url]))).find(Boolean);
				if (inside) point = await codePoint(inside);
				else if (!point && name) {
					const items = await searchMap(name, locale, me || all[0]);
					if (run === searchRun.current) setFound(items.length ? { items } : { linkFailed: true });
					return true;
				}
			} else if (!point) {
				point = await codePoint(code);
				name = '';
			}
		} catch {
			point = null;
		}
		if (run !== searchRun.current) return true;
		if (!point) {
			setFound({ linkFailed: true });
			return true;
		}
		setText('');
		setFound(null);
		openForm({ ...point, name });
		return true;
	};
	/** A short plus code only means something near the area written beside it. */
	const codePoint = async ({ code, area }) => {
		const near = area && code.indexOf('+') < 8 ? (await searchMap(area, locale, me || all[0]))[0] : null;
		return plusCodePoint(code, near || me || all[0] || CAIRO);
	};
	const search = async event => {
		event.preventDefault();
		const query = text.trim();
		if (!query || (await locate(query))) return;
		const run = (searchRun.current += 1);
		setFound({ busy: true });
		try {
			const items = await searchMap(query, locale, me || all[0]);
			if (run === searchRun.current) setFound({ items });
		} catch {
			if (run === searchRun.current) setFound({ error: true });
		}
	};
	const type = value => {
		searchRun.current += 1;
		setText(value);
		setFound(null);
	};
	/** Pasting a link or coordinates goes straight to the place; line breaks survive, so the name above a link is kept. */
	const paste = event => {
		const value = event.clipboardData.getData('text').trim();
		if (!linkIn(value) && !parsePoint(value) && !plusCodeIn(value)) return;
		event.preventDefault();
		setText(value.replace(/\s+/g, ' '));
		void locate(value);
	};

	const needle = text.trim().toLowerCase();
	const stars = all.filter(p => p.favorite);
	const ordered = [...stars, ...all.filter(p => !p.favorite)];
	const shown = needle ? ordered.filter(p => `${p.name} ${p.notes}`.toLowerCase().includes(needle)) : onlyStars ? stars : ordered;
	const noFix = typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent) ? t.noFix : t.noFixPc;

	return (
		<div className={`pl${closed ? ' is-closed' : ''}`} dir={rtl ? 'rtl' : 'ltr'}>
			<div className="pl-stage">
				<PlacesMap
					look={look}
					onLook={setLook}
					panelClosed={closed}
					onPanel={() => setClosed(false)}
					plan={plan}
					places={all}
					stops={stops}
					openId={openId}
					targetId={target?.id}
					draft={draft}
					me={me}
					line={line}
					follow={follow}
					focus={focus}
					onFollow={next => {
						setFollow(next);
						if (next) start();
					}}
					onPick={pick}
					onOpen={open}
					t={t}
				/>
				{draft && !draft.editing ? (
					<div className="pl-here">
						<button type="button" className="pl-btn is-main" onClick={() => openForm(draft)}><MapPin />{t.here}</button>
						<button type="button" className="pl-btn" onClick={() => { placeMe({ lat: draft.lat, lng: draft.lng }); setDraft(null); }}><PersonStanding />{t.iAmHere}</button>
						<button type="button" className="pl-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setDraft(null)}><X /></button>
					</div>
				) : null}
			</div>

			<aside className="pl-side">
				{draft?.editing ? (
					<div className="pl-body nice-scroll">{failed === 'old' ? <p className="pl-warn" role="alert">{t.oldServer}</p> : null}<PlaceForm key={draft.id || 'new'} draft={draft} onDraft={next => setDraft(prev => ({ ...prev, ...next }))} onSave={save} onCancel={closeForm} busy={busy} t={t} /></div>
				) : (
					<>
						<div className="pl-top">
						<header className="pl-head">
							<h1>{t.title}</h1>
							{/* A new pin starts where he is, or in the middle of what he already saved. */}
							<button type="button" className="pl-btn is-main" disabled={!places} onClick={() => { const { lat, lng } = me || all[0] || CAIRO; openForm({ lat, lng }); }}><Plus />{t.add}</button>
							<button type="button" className="pl-icon pl-close" aria-expanded={!closed} title={closed ? t.openPanel : t.closePanel} aria-label={closed ? t.openPanel : t.closePanel} onClick={() => setClosed(!closed)}><PanelRightClose /><ChevronDown /></button>
						</header>
						<form className="pl-search" role="search" onSubmit={search}>
							<input value={text} dir={text ? 'auto' : undefined} enterKeyHint="search" autoComplete="off" aria-label={t.searchLabel} placeholder={t.searchHint} onFocus={() => closed && setClosed(false)} onPaste={paste} onChange={e => type(e.target.value)} />
							{text ? <button type="button" className="pl-icon" title={t.clear} aria-label={t.clear} onClick={() => type('')}><X /></button> : null}
							<button type="submit" className="pl-icon" title={t.searchGo} aria-label={t.searchGo}>{found?.busy ? <LoaderCircle className="animate-spin" /> : <Search />}</button>
						</form>
						</div>
						<div className="pl-body nice-scroll" ref={panel}>
						{found?.locating ? <p className="pl-hint" role="status">{t.locating}</p> : null}
						{found?.linkFailed ? <p className="pl-hint" role="alert">{t.linkFailed}</p> : null}

						<div className="pl-track">
							{tracking || status === 'manual' ? (
								<>
									<p role="status"><i className={`is-${status}`} aria-hidden />{status === 'on' ? (me.accuracy > 100 ? t.weak(me.accuracy) : t.tracking) : status === 'manual' ? t.manual : status === 'nofix' ? noFix : t.finding}</p>
									<button type="button" className="pl-text" onClick={() => { setFollow(false); stop(); }}>{t.trackOff}</button>
								</>
							) : (
								<>
									<p role={status === 'off' ? undefined : 'alert'}>{status === 'denied' ? t.denied : status === 'nofix' ? noFix : t.trackWhy}</p>
									<button type="button" className="pl-text" onClick={track}>{t.trackOn}</button>
								</>
							)}
						</div>

						{target ? <NextStop key={target.id} stop={target} after={left[1]} me={me} road={goodRoad} status={status} busy={busy} onTrack={track} onDone={() => setDone(target, true)} t={t} /> : null}

						{failed ? (
							<div className="pl-blank" role="alert"><p>{failed === 'old' ? t.oldServer : t.loadFailed}</p><button type="button" className="pl-btn" onClick={load}>{t.retry}</button></div>
						) : !places ? (
							<div className="pl-blank" role="status" aria-label={t.loading}><LoaderCircle className="animate-spin" /></div>
						) : (
							<>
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
								) : null}

								<section>
									<div className="pl-sub">
										<h2><button type="button" className="pl-fold" aria-expanded={listOpen || Boolean(needle)} onClick={() => setListOpen(!listOpen)}><ChevronDown />{t.saved}{all.length ? <small>{all.length}</small> : null}</button></h2>
										{all.length && listOpen ? (
											<div className="pl-pick">
												<button type="button" aria-pressed={!onlyStars} onClick={() => setOnlyStars(false)}>{t.showAll}</button>
												<button type="button" aria-pressed={onlyStars} onClick={() => setOnlyStars(true)}><Star />{t.favorites}</button>
											</div>
										) : null}
									</div>
									{listOpen || needle ? <>
									{all.length && !stops.length && !needle ? <p className="pl-hint">{t.tripEmpty}</p> : null}
									{shown.length ? (
										<ul className="pl-list">
											{shown.map(place => (
												<PlaceRow onStar={star} key={place.id} place={place} open={openId === place.id} me={me} busy={busy} onOpen={open} onTrip={p => setTrip(p.tripOrder === null ? [...tripIds, p.id] : tripIds.filter(id => id !== p.id))} onEdit={openForm} onRemove={remove} t={t} />
											))}
										</ul>
									) : needle ? (found ? null : <p className="pl-hint">{t.noMatch}</p>) : onlyStars ? <p className="pl-hint">{t.noFavorites}</p> : (
										<div className="pl-blank"><b>{t.empty}</b><p>{t.emptyHow}</p></div>
									)}
									</> : null}
									{needle && !found ? <button type="button" className="pl-text" onClick={search}><Search />{t.searchGo}</button> : null}
									{found?.error ? <p className="pl-hint" role="alert">{t.searchFailed}</p> : null}
									{found?.items ? (
										<div aria-live="polite">
											<div className="pl-sub"><h2>{t.fromMap}</h2></div>
											{found.items.length ? (
												<ul className="pl-list">
													{found.items.map(item => (
														<li key={item.id}>
															<button type="button" className="pl-row" onClick={() => openForm({ name: item.name, lat: item.lat, lng: item.lng })}>
																<span className="pl-face is-gray"><MapPin aria-hidden /></span>
																<span className="pl-row__two"><b dir="auto">{item.name}</b><small dir="auto">{item.address}</small></span>
																{me ? <small>{distanceText(metersBetween(me, item), t)}</small> : null}
															</button>
														</li>
													))}
												</ul>
											) : <p className="pl-hint">{t.noResults}</p>}
										</div>
									) : null}
								</section>
							</>
						)}
						</div>
					</>
				)}
			</aside>
		</div>
	);
}
