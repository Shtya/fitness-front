import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { COLORS, ICONS, MODES } from './place-icons';

let rideKey = 0;
const keyed = ride => ({ ...ride, key: (rideKey += 1) });

/** Adding and editing. The pin lives on the map, so `draft` (point, type, colour) belongs to the page. */
export default function PlaceForm({ draft, onDraft, onSave, onCancel, onTouched, busy, t }) {
	const [name, setName] = useState(draft.name || '');
	const [notes, setNotes] = useState(draft.notes || '');
	const [rides, setRides] = useState(() => (draft.rides || []).map(keyed));
	const setRide = (key, change) => setRides(list => list.map(r => (r.key === key ? { ...r, ...change } : r)));

	const touched = name !== (draft.name || '') || notes !== (draft.notes || '') || rides.length !== (draft.rides || []).length;
	useEffect(() => onTouched(touched), [touched, onTouched]);

	const submit = event => {
		event.preventDefault();
		if (!name.trim() || busy) return;
		onSave({ name: name.trim(), lat: draft.lat, lng: draft.lng, icon: draft.icon, color: draft.color, notes: notes.trim(), rides: rides.map(({ mode, text }) => ({ mode, text: text.trim() })) });
	};

	return (
		<form className="pl-form" onSubmit={submit}>
			<h2>{draft.id ? t.editTitle : t.newTitle}</h2>
			<p className="pl-hint">{t.pinHint}</p>
			<label className="pl-field">
				<span>{t.name}</span>
				<input className="pl-input" dir={name ? 'auto' : undefined} autoFocus={!draft.id} maxLength={120} value={name} placeholder={t.namePh} onChange={e => setName(e.target.value)} />
			</label>

			<fieldset className="pl-field">
				<legend>{t.icon}</legend>
				<div className="pl-types">
					{Object.entries(ICONS).map(([id, Icon]) => (
						<label key={id}>
							<input type="radio" name="icon" checked={draft.icon === id} onChange={() => onDraft({ icon: id })} />
							<Icon aria-hidden /><span>{t.icons[id]}</span>
						</label>
					))}
				</div>
			</fieldset>

			<fieldset className="pl-field">
				<legend>{t.color}</legend>
				<div className="pl-colors">
					{COLORS.map(id => (
						<label key={id} className={`is-${id}`} title={t.colors[id]}>
							<input type="radio" name="color" aria-label={t.colors[id]} checked={draft.color === id} onChange={() => onDraft({ color: id })} />
						</label>
					))}
				</div>
			</fieldset>

			<fieldset className="pl-field">
				<legend>{t.rides}</legend>
				{rides.map(ride => (
					<div key={ride.key} className="pl-ride">
						<select className="pl-input" aria-label={t.rideMode} value={ride.mode} onChange={e => setRide(ride.key, { mode: e.target.value })}>
							{Object.keys(MODES).map(id => <option key={id} value={id}>{t.modes[id]}</option>)}
						</select>
						<button type="button" className="pl-icon" title={t.dropRide} aria-label={t.dropRide} onClick={() => setRides(list => list.filter(r => r.key !== ride.key))}><X /></button>
						<input className="pl-input" dir={ride.text ? 'auto' : undefined} maxLength={300} aria-label={t.rideText} placeholder={t.ridePh} value={ride.text} onChange={e => setRide(ride.key, { text: e.target.value })} />
					</div>
				))}
				{rides.length < 12 ? <button type="button" className="pl-text" onClick={() => setRides(list => [...list, keyed({ mode: 'microbus', text: '' })])}><Plus />{t.addRide}</button> : null}
			</fieldset>

			<label className="pl-field">
				<span>{t.notes}</span>
				<textarea className="pl-input" dir={notes ? 'auto' : undefined} rows={4} maxLength={4000} value={notes} placeholder={t.notesPh} onChange={e => setNotes(e.target.value)} />
			</label>

			<div className="pl-form__foot">
				<button type="submit" className="pl-btn is-main" disabled={!name.trim() || busy}>{busy ? t.saving : t.save}</button>
				<button type="button" className="pl-btn" onClick={onCancel}>{t.cancel}</button>
			</div>
		</form>
	);
}
