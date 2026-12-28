import { Fragment, useState } from 'react';
import { ArrowDown, ArrowUp, Check, CircleCheck, Navigation, Pencil, Plus, Satellite, Star, Trash2, Undo2, X } from 'lucide-react';
import { ICONS, MODES } from './place-icons';
import { googleSatellite, directionsUrl, distanceText, durationText, hasArrived, metersBetween } from './places-lib';

export function Rides({ rides, t }) {
	if (!rides?.length) return null;
	return (
		<ol className="pl-rides">
			{rides.map((ride, i) => {
				const Icon = MODES[ride.mode];
				return <li key={i}><Icon aria-hidden /><span><b>{t.modes[ride.mode]}</b>{ride.text ? <span dir="auto">{ride.text}</span> : null}</span></li>;
			})}
		</ol>
	);
}

/** The stop he is heading to: how far is left, what to ride, and the button that moves on. */
export function NextStop({ stop, after, me, road, status, onTrack, onDone, busy, t }) {
	const meters = me ? metersBetween(me, stop) : null;
	const [before, distance, afterwards] = t.left(distanceText(road ? road.meters : meters ?? 0, t));
	const arrived = meters !== null && hasArrived(meters, me.accuracy);
	return (
		<section className="pl-next" aria-label={t.going}>
			<p className="pl-next__to">{t.going}</p>
			<h2 dir="auto">{stop.name}</h2>
			{meters === null ? (
				status === 'finding' ? <p className="pl-hint" role="status">{t.finding}</p> : (
					<button type="button" className="pl-btn is-soft" onClick={onTrack}>{t.trackOn}</button>
				)
			) : arrived ? (
				<p className="pl-next__left" role="status"><b>{t.arrived}</b></p>
			) : (
				<div>
					<p className="pl-next__left">{before}<b>{distance}</b>{afterwards}</p>
					<p className="pl-hint">{road ? t.byRoad(road.minutes) : t.straight}</p>
				</div>
			)}
			<Rides rides={stop.rides} t={t} />
			{stop.notes ? <p className="pl-notes" dir="auto">{stop.notes}</p> : null}
			<div className="pl-next__do">
				<button type="button" className="pl-btn is-main" disabled={busy} onClick={onDone}><Check />{after ? t.finishNext(after.name) : t.finish}</button>
				<a className="pl-btn" href={directionsUrl(stop)} target="_blank" rel="noreferrer"><Navigation />{t.directions}</a>
			</div>
		</section>
	);
}

function Leg({ leg, t }) {
	if (!leg) return null;
	return <li className="pl-leg">{[distanceText(leg.meters, t), leg.minutes && durationText(leg.minutes, t)].filter(Boolean).join(' · ')}</li>;
}

export function TripRows({ plan, back, stops, targetId, busy, onOpen, onMove, onDrop, onDone, t }) {
	return (
		<ol className="pl-trip">
			{stops.map((stop, i) => (
				<Fragment key={stop.id}>
				<li className={`${stop.doneAt ? 'is-done' : ''} ${stop.id === targetId ? 'is-target' : ''}`}>
					<button type="button" className="pl-tick" disabled={busy} aria-pressed={Boolean(stop.doneAt)} title={stop.doneAt ? t.undoDone : t.markDone} aria-label={`${stop.doneAt ? t.undoDone : t.markDone}: ${stop.name}`} onClick={() => onDone(stop)}>
						{stop.doneAt ? <Check /> : i + 1}
					</button>
					<button type="button" className="pl-trip__name" dir="auto" onClick={() => onOpen(stop.id)}>{stop.name}</button>
					<button type="button" className="pl-icon" disabled={busy || i === 0} title={t.up} aria-label={`${t.up}: ${stop.name}`} onClick={() => onMove(stop.id, -1)}><ArrowUp /></button>
					<button type="button" className="pl-icon" disabled={busy || i === stops.length - 1} title={t.down} aria-label={`${t.down}: ${stop.name}`} onClick={() => onMove(stop.id, 1)}><ArrowDown /></button>
					<button type="button" className="pl-icon" disabled={busy} title={t.dropTrip} aria-label={`${t.dropTrip}: ${stop.name}`} onClick={() => onDrop(stop.id)}><X /></button>
				</li>
				<Leg leg={plan?.legs[i]} t={t} />
				</Fragment>
			))}
			{back && stops.length > 1 ? <li className="pl-back"><span className="pl-tick"><Undo2 /></span><b dir="auto">{t.backTo(stops[0].name)}</b></li> : null}
		</ol>
	);
}

export function PlaceRow({ onStar, place, open, me, busy, onOpen, onTrip, onEdit, onRemove, t }) {
	const [asking, setAsking] = useState(false);
	const Icon = ICONS[place.icon] || ICONS.pin;
	const inTrip = place.tripOrder !== null;
	return (
		<li id={`place-${place.id}`} className={open ? 'is-open' : ''}>
			<div className="pl-line">
			<button type="button" className="pl-row" aria-expanded={open} onClick={() => onOpen(open ? null : place.id)}>
				<span className={`pl-face is-${place.color}`}><Icon aria-hidden /></span>
				<b dir="auto">{place.name}</b>
				{me ? <small>{distanceText(metersBetween(me, place), t)}</small> : null}
			</button>
			<button type="button" className="pl-icon pl-star" disabled={busy} aria-pressed={place.favorite} title={place.favorite ? t.unstar : t.star} aria-label={`${place.favorite ? t.unstar : t.star}: ${place.name}`} onClick={() => onStar(place)}><Star /></button>
			</div>
			{open ? (
				<div className="pl-more">
					<Rides rides={place.rides} t={t} />
					{place.notes ? <p className="pl-notes" dir="auto">{place.notes}</p> : null}
					{asking ? (
						<div className="pl-ask" role="alertdialog" aria-label={t.removeAsk(place.name)}>
							<p>{t.removeAsk(place.name)}</p>
							<button type="button" className="pl-btn is-danger" disabled={busy} onClick={() => onRemove(place)}>{t.removeYes}</button>
							<button type="button" className="pl-btn" autoFocus onClick={() => setAsking(false)}>{t.cancel}</button>
						</div>
					) : (
						<div className="pl-more__do">
							<button type="button" className={`pl-btn ${inTrip ? '' : 'is-soft'}`} disabled={busy} onClick={() => onTrip(place)}>{inTrip ? <CircleCheck /> : <Plus />}{inTrip ? t.dropTrip : t.addTrip}</button>
							<a className="pl-icon" href={directionsUrl(place)} target="_blank" rel="noreferrer" title={t.directions} aria-label={t.directions}><Navigation /></a>
							<a className="pl-icon" href={googleSatellite(place)} target="_blank" rel="noreferrer" title={t.google} aria-label={t.google}><Satellite /></a>
							<button type="button" className="pl-icon" title={t.edit} aria-label={t.edit} onClick={() => onEdit(place)}><Pencil /></button>
							<button type="button" className="pl-icon is-danger" title={t.remove} aria-label={t.remove} onClick={() => setAsking(true)}><Trash2 /></button>
						</div>
					)}
				</div>
			) : null}
		</li>
	);
}
