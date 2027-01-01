'use client';

import { CalendarClock, Send } from 'lucide-react';
import { addDays, dayKey, weekDays } from './social-lib';
import { Thumb, useWords } from './parts';

export const UNITS = { second: { ms: 1000, most: 600 }, minute: { ms: 60000, most: 1440 }, hour: { ms: 3600000, most: 720 }, day: { ms: 86400000, most: 60 } };
const READY = [['second', 1], ['minute', 1], ['minute', 10], ['hour', 1], ['hour', 12], ['day', 1], ['day', 7]];
const SHOWN = 4;

/** The n-th time after the first. Days keep the same hour when the clocks change. */
export const nth = (start, every, n) => (every.unit === 'day' ? addDays(start, every.n * n) : new Date(+start + every.n * n * UNITS[every.unit].ms));
export const goodGap = ({ unit, n }) => Number.isInteger(n) && n >= 1 && n <= UNITS[unit].most;

/** Facebook needs about half a minute for a post: closer than that, each goes out right after the one before it. */
export const isTight = ({ unit, n }) => unit === 'second' && n < 30;

export const gapWords = ({ unit, n }, m, f) => (unit === 'hour' && n === 12 ? m.twice : unit === 'day' && n === 7 ? m.weekly : m.gap(unit, n, f.number(n)));

/** When the first one goes out, how far apart the rest are, and what that comes to for the posts he picked. */
export default function When({ value, onChange, start, picked, ready, children }) {
	const { t, f, rtl } = useWords();
	const m = t.many;
	const { begin, day, hour, every } = value;
	const set = patch => onChange({ ...value, ...patch });
	const weekday = new Intl.DateTimeFormat(rtl ? 'ar-EG' : 'en-GB', { weekday: rtl ? 'long' : 'short' });
	const rows = picked.map((item, n) => ({ item, n })).filter(({ n }) => n < SHOWN || n === picked.length - 1);
	const hidden = picked.length - rows.length;
	return (
		<div className="so-plan">
			<div className="so-plan__set">
				<div className="so-plan__part">
					<h3>{m.start}</h3>
					<div className="so-kinds is-small" role="radiogroup" aria-label={m.start}>
						{[['now', Send], ['at', CalendarClock]].map(([key, Icon]) => <label key={key}><input type="radio" name="begin" checked={begin === key} onChange={() => set({ begin: key })} /><Icon aria-hidden /><span><b>{m.begin[key][0]}</b>{m.begin[key][1]}</span></label>)}
					</div>
					{begin === 'at' && (
						<>
							<div className="so-days">{weekDays(0).map((d, i) => <button type="button" key={dayKey(d)} aria-pressed={day === dayKey(d)} onClick={() => set({ day: dayKey(d) })}><span>{i === 0 ? t.today : weekday.format(d)}</span><b>{f.number(d.getDate())}</b></button>)}</div>
							<div className="so-exact">
								<label><span>{t.time}</span><input type="time" name="hour" value={hour} onChange={e => set({ hour: e.target.value })} /></label>
								<label><span>{t.otherDay}</span><input type="date" min={dayKey(new Date())} value={day} onChange={e => set({ day: e.target.value })} /></label>
							</div>
						</>
					)}
				</div>
				<div className="so-plan__part">
					<h3>{m.every}</h3>
					<div className="so-gap">
						<label><span>{m.each}</span><input type="number" name="gap" min={1} max={UNITS[every.unit].most} inputMode="numeric" aria-invalid={!goodGap(every)} value={Number.isNaN(every.n) ? '' : every.n} onChange={e => set({ every: { ...every, n: e.target.valueAsNumber } })} /></label>
						<div className="so-switch">{Object.keys(UNITS).map(unit => <label key={unit}><input type="radio" name="unit" checked={every.unit === unit} onChange={() => set({ every: { ...every, unit } })} /><span>{m.units[unit]}</span></label>)}</div>
					</div>
					<div className="so-chips">{READY.map(([unit, n]) => <button type="button" key={unit + n} aria-pressed={every.unit === unit && every.n === n} onClick={() => set({ every: { unit, n } })}>{gapWords({ unit, n }, m, f)}</button>)}</div>
					{(every.unit === 'second' || (every.unit === 'minute' && every.n < 3)) && <p className="so-hint">{isTight(every) ? m.tight : m.late}</p>}
					{!goodGap(every) && <p className="so-error" role="alert">{m.badGap}</p>}
				</div>
				{children}
			</div>
			<div className="so-plan__see">
				<h3>{m.see}</h3>
				{!picked.length ? <p className="so-hint">{m.seeNone}</p> : !ready ? <p className="so-hint">{goodGap(every) ? t.problems.past : m.badGap}</p> : (
					<ol>
						{rows.map(({ item, n }, i) => (
							<li key={item.id}>
								{hidden > 0 && i === rows.length - 1 && <p className="so-plan__gap">{m.between(f.number(hidden))}</p>}
								<span className="so-plan__n">{f.number(n + 1)}</span>
								<div><b>{n === 0 && begin === 'now' ? t.now : n > 0 && isTight(every) ? m.after : f.when(nth(start, every, n))}</b><span dir="auto">{item.text.trim().split('\n')[0] || t.noText}</span></div>
								{(item.small?.[0] || item.film) && <Thumb src={item.small?.[0]} video={item.film} />}
							</li>
						))}
					</ol>
				)}
			</div>
		</div>
	);
}
