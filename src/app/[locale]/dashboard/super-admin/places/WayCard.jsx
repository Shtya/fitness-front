import { useState } from 'react';
import { ArrowUp, ArrowUpDown, Car, CircleDot, CornerUpLeft, CornerUpRight, ExternalLink, Flag, Footprints, ListOrdered, LoaderCircle, MoveUpLeft, MoveUpRight, Navigation, RotateCw, Square, TramFront, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import { distanceText, durationText, transitUrl } from './places-lib';
import { LINES, STATIONS, stationName } from './metro';

const TURNS = { depart: Navigation, arrive: Flag, right: CornerUpRight, 'sharp-right': CornerUpRight, 'slight-right': MoveUpRight, left: CornerUpLeft, 'sharp-left': CornerUpLeft, 'slight-left': MoveUpLeft, straight: ArrowUp, uturn: Undo2, round: RotateCw };
const TYPES = { car: Car, foot: Footprints, metro: TramFront };

/** What to do next, large enough to read at a glance. */
export function TurnBanner({ nav, t }) {
	const { spot, route } = nav;
	if (!spot || !route) return <div className="pl-turn" role="status"><LoaderCircle className="animate-spin" /><p>{t.wayLoading}</p></div>;
	const Icon = TURNS[spot.step.turn];
	const After = spot.after && spot.after.at - spot.step.at < 250 ? TURNS[spot.after.turn] : null;
	return (
		<div className="pl-turn" role="status">
			<Icon aria-hidden />
			<p><b>{distanceText(spot.meters, t)}</b><span dir="auto">{t.turn(spot.step)}</span></p>
			{After ? <small>{t.then}<After role="img" aria-label={t.turn(spot.after)} /></small> : null}
		</div>
	);
}

function EndPick({ label, value, onPick, own, places, locale, t }) {
	const custom = value && !value.key;
	return (
		<label className="pl-end">
			<span>{label}</span>
			<select className="pl-input" value={custom ? 'custom' : value?.key || 'me'} onChange={event => onPick(event.target.value)}>
				{own ? <option value="me">{t.myPlace}</option> : null}
				{custom ? <option value="custom">{value.name || t.thisSpot}</option> : null}
				{places.length ? <optgroup label={t.tabs.places}>{places.map(p => <option key={p.id} value={`p:${p.id}`}>{p.name}</option>)}</optgroup> : null}
				{LINES.map(line => <optgroup key={line.id} label={`${line[locale === 'ar' ? 'ar' : 'en']}: ${stationName(line.stops.at(-1), locale)}`}>{line.stops.map(id => <option key={id} value={`s:${id}`}>{t.station(stationName(id, locale))}</option>)}</optgroup>)}
			</select>
		</label>
	);
}

function MetroSteps({ trip, locale, t }) {
	const name = id => stationName(id, locale);
	return (
		<ol className="pl-metro">
			{trip.access.meters > 60 ? <li><i />{t.toStation(trip.access.how, name(trip.access.id), distanceText(trip.access.meters, t), trip.access.minutes)}</li> : null}
			{trip.rides.map((ride, i) => (
				<li key={ride.from} style={{ '--c': ride.line.color }}>
					<i className="is-line" />
					<span><b>{i ? t.changeAt(name(ride.from)) : t.boardAt(name(ride.from))}</b><span>{t.rideOn(ride.line[locale === 'ar' ? 'ar' : 'en'], ride.ends.map(name).join(t.or))}</span><span>{t.offAt(name(ride.to), ride.stops)}</span></span>
				</li>
			))}
			{trip.leave.meters > 60 ? <li><i />{t.fromStation(trip.leave.how, distanceText(trip.leave.meters, t), trip.leave.minutes)}</li> : null}
		</ol>
	);
}

/** Directions: from, to, how, and then the drive itself. */
export default function WayCard({ nav, trip, places, me, status, onLocate, onGo, locale, t }) {
	const [listed, setListed] = useState(false);
	const { way, route, spot, going, arrived, waiting, problem } = nav;
	if (going) {
		const until = spot && new Date(Date.now() + spot.minutes * 60000).toLocaleTimeString(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: 'numeric', minute: '2-digit' });
		return (
			<section className="pl-way is-going" aria-label={t.way}>
				<p>{spot ? <><b>{durationText(spot.minutes, t)}</b><span>{distanceText(spot.left, t)} · {t.arriveAt(until)}</span></> : t.wayLoading}</p>
				<button type="button" className="pl-icon" aria-pressed={!nav.mute} title={nav.mute ? t.voiceOn : t.voiceOff} aria-label={nav.mute ? t.voiceOn : t.voiceOff} onClick={nav.hush}>{nav.mute ? <VolumeX /> : <Volume2 />}</button>
				<button type="button" className="pl-btn is-danger" onClick={nav.stop}><Square />{t.wayStop}</button>
			</section>
		);
	}
	const pick = side => key => {
		if (key === 'custom') return;
		if (key === 'me') nav.open({ [side]: null });
		else {
			const id = key.slice(2);
			const point = key[0] === 's' ? { ...STATIONS[id], name: t.station(stationName(id, locale)) } : places.find(p => p.id === id);
			nav.open({ [side]: { key, name: point.name, lat: point.lat, lng: point.lng } });
		}
	};
	const start = way.from || me;
	return (
		<section className="pl-way nice-scroll" aria-label={t.way}>
			<header>
				<div className="pl-pick" role="group" aria-label={t.rideMode}>
					{Object.entries(TYPES).map(([id, Icon]) => <button key={id} type="button" aria-pressed={way.mode === id} onClick={() => nav.open({ mode: id })}><Icon />{t.wayBy[id]}</button>)}
				</div>
				<button type="button" className="pl-icon" title={t.closeShort} aria-label={t.closeShort} onClick={nav.close}><X /></button>
			</header>
			<div className="pl-ends">
				<CircleDot aria-hidden /><EndPick own label={t.wayFrom} value={way.from} onPick={pick('from')} places={places} locale={locale} t={t} />
				<Flag aria-hidden /><EndPick label={t.wayTo} value={way.to} onPick={pick('to')} places={places} locale={locale} t={t} />
				<button type="button" className="pl-icon" disabled={!start} title={t.waySwap} aria-label={t.waySwap} onClick={() => nav.open({ from: way.to, to: way.from || { name: t.myPlace, lat: me.lat, lng: me.lng } })}><ArrowUpDown /></button>
			</div>
			{waiting ? (
				<div className="pl-way__say" role="status"><p>{status === 'finding' ? t.finding : t.wayNeedsMe}</p>{status === 'finding' ? null : <button type="button" className="pl-btn is-soft" onClick={onLocate}>{t.trackOn}</button>}</div>
			) : way.mode === 'metro' ? (
				trip ? (
					<>
						<p className="pl-way__sum"><b>{durationText(trip.minutes, t)}</b><span>{t.stops(trip.stops)}{trip.rides.length > 1 ? ` · ${t.changes(trip.rides.length - 1)}` : ''}</span></p>
						<MetroSteps trip={trip} locale={locale} t={t} />
						<p className="pl-hint">{t.metroNote}</p>
					</>
				) : <p className="pl-way__say">{t.metroNone}</p>
			) : problem ? (
				<div className="pl-way__say" role="alert"><p>{t.wayFailed}</p><button type="button" className="pl-btn" onClick={nav.retry}>{t.retry}</button></div>
			) : !route ? <p className="pl-way__say" role="status"><LoaderCircle className="animate-spin" />{t.wayLoading}</p> : (
				<>
					<p className="pl-way__sum"><b>{durationText(route.minutes, t)}</b><span>{distanceText(route.meters, t)}{way.mode === 'car' ? ` · ${t.noTraffic}` : ''}</span></p>
					{arrived ? <p className="pl-way__sum" role="status"><b>{t.arrived}</b></p> : null}
					<div className="pl-way__do">
						<button type="button" className="pl-btn is-main" onClick={onGo}><Navigation />{t.wayGo}</button>
						<button type="button" className="pl-btn" aria-expanded={listed} onClick={() => setListed(!listed)}><ListOrdered />{t.waySteps}</button>
					</div>
					{listed ? (
						<ol className="pl-steps">
							{route.steps.map((step, i) => {
								const Icon = TURNS[step.turn];
								return <li key={i}><Icon aria-hidden /><span dir="auto">{t.turn(step)}</span>{route.steps[i + 1] ? <small>{distanceText(route.steps[i + 1].at - step.at, t)}</small> : null}</li>;
							})}
						</ol>
					) : null}
				</>
			)}
			{start && way.mode === 'metro' ? <a className="pl-text" href={transitUrl(start, way.to)} target="_blank" rel="noreferrer"><ExternalLink />{t.transit}</a> : null}
		</section>
	);
}
