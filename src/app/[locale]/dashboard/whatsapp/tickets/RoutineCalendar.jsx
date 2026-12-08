'use client';

/*
 * The Habits chat calendar: the coming month (from this week to five weeks out), one cell per
 * day showing what is due that day; picking a day lists its items with their times (and, for
 * today and past days, whether each was done). Opening an item edits it.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarDays, Check, ChevronRight, X } from 'lucide-react';
import { activeHabits, addDays, dayState, fmtTime, normalizeRemind, parseDay, weekday } from './habits-model';
import { useEscape } from './RoutineOptions';

const SPAN = 35; // days shown from today

const C = {
	en: {
		title: 'Calendar',
		range: (a, b) => `${a} – ${b}`,
		today: 'Today',
		tomorrow: 'Tomorrow',
		none: 'Nothing planned this day',
		count: n => `${n} habit${n === 1 ? '' : 's'}`,
		anyTime: 'Any time',
		done: 'Done',
		skipped: 'Skipped',
		missed: 'Missed',
		close: 'Close',
		more: n => `+${n}`,
	},
	ar: {
		title: 'التقويم',
		range: (a, b) => `${a} – ${b}`,
		today: 'النهارده',
		tomorrow: 'بكرة',
		none: 'مفيش حاجة في اليوم ده',
		count: n => (n === 1 ? 'عادة واحدة' : n === 2 ? 'عادتين' : `${n} عادات`),
		anyTime: 'أي وقت',
		done: 'تمّت',
		skipped: 'اتخطّت',
		missed: 'فاتت',
		close: 'إغلاق',
		more: n => `+${n}`,
	},
};

const timeOf = h => normalizeRemind(h?.remind).time;

/** Items due on a day (or checked that day), in time order; paused / not planned left out. */
export function dueOn(items, day, today) {
	return activeHabits(items)
		.map(h => ({ h, s: dayState(h, day, today) }))
		.filter(x => x.s !== 'off' && x.s !== 'rest')
		.sort((a, b) => (timeOf(a.h) || '99').localeCompare(timeOf(b.h) || '99'));
}

/** Weeks start on Saturday (in both languages). */
export const weekStartOf = day => addDays(day, -((weekday(day) - 6 + 7) % 7));

export function RoutineCalendar({ ar, items, today, initialDay, onEdit, onClose }) {
	const t = C[ar ? 'ar' : 'en'];
	const loc = ar ? 'ar-EG' : 'en-US';
	useEscape(onClose);
	const [day, setDay] = useState(initialDay || today);
	const gridRef = useRef(null);

	const last = addDays(today, SPAN - 1);
	const first = weekStartOf(today);
	const cells = useMemo(() => {
		const out = [];
		const end = addDays(weekStartOf(last), 6);
		for (let d = first; d <= end; d = addDays(d, 1)) out.push({ d, list: d > last ? [] : dueOn(items, d, today) });
		return out;
	}, [items, today, first, last, ar]);
	const heads = cells.slice(0, 7).map(c => parseDay(c.d).toLocaleDateString(loc, { weekday: 'short' }));
	const fmt = (d, o) => parseDay(d).toLocaleDateString(loc, o);
	const label = d => (d === today ? t.today : d === addDays(today, 1) ? t.tomorrow : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
	const picked = cells.find(c => c.d === day) || cells.find(c => c.d === today);

	useEffect(() => {
		gridRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
	}, []);

	// Arrow keys move the picked day (a week up / down), inside the shown range.
	const onKey = e => {
		const step = { ArrowLeft: ar ? 1 : -1, ArrowRight: ar ? -1 : 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
		if (!step) return;
		e.preventDefault();
		const next = addDays(day, step);
		if (next < first || next > last) return;
		setDay(next);
		requestAnimationFrame(() => gridRef.current?.querySelector(`[data-day="${next}"]`)?.focus());
	};

	return (
		<div className="rto-scrim" role="presentation" onPointerDown={e => e.target === e.currentTarget && onClose()}>
			<div className="rto-sheet is-cal" role="dialog" aria-modal="true" aria-label={t.title} dir={ar ? 'rtl' : 'ltr'}>
				<header className="rto-sheet__head">
					<span className="rto-sheet__icon is-cal" aria-hidden>
						<CalendarDays size={18} />
					</span>
					<div className="hcal-head">
						<h3>{t.title}</h3>
						<p>{t.range(fmt(today, { day: 'numeric', month: 'short' }), fmt(last, { day: 'numeric', month: 'short' }))}</p>
					</div>
					<button type="button" className="rto-x" onClick={onClose} aria-label={t.close}>
						<X size={18} />
					</button>
				</header>
				<div className="rto-sheet__body hcal-body">
					<div className="hcal-week" aria-hidden>
						{heads.map((w, i) => (
							<span key={i}>{w}</span>
						))}
					</div>
					<div className="hcal-grid" ref={gridRef} role="group" aria-label={t.title} onKeyDown={onKey}>
						{cells.map(({ d, list }, i) => {
							const out = d < first || d > last;
							const past = d < today;
							const dt = parseDay(d);
							const showMonth = dt.getDate() === 1 || i === 0;
							const doneN = list.filter(x => x.s === 'done').length;
							return (
								<button
									key={d}
									type="button"
									data-day={d}
									disabled={out}
									tabIndex={d === day ? 0 : -1}
									aria-pressed={d === day}
									aria-label={`${label(d)} — ${list.length ? t.count(list.length) : t.none}`}
									className={`hcal-cell${d === today ? ' is-today' : ''}${past ? ' is-past' : ''}${out ? ' is-out' : ''}${d === day ? ' is-on' : ''}${list.length ? ' has' : ''}`}
									onClick={() => setDay(d)}
								>
									<span className="hcal-cell__num">
										{dt.toLocaleDateString(loc, { day: 'numeric' })}
										{showMonth && !out ? <small>{dt.toLocaleDateString(loc, { month: 'short' })}</small> : null}
									</span>
									{!out && list.length ? (
										<span className="hcal-cell__marks" aria-hidden>
											{past ? (
												<span className={`hcal-cell__ratio${doneN === list.length ? ' is-full' : ''}`}>
													{doneN}/{list.length}
												</span>
											) : (
												<>
													{list.slice(0, 2).map(({ h }) => (
														<span key={h.id} className="hcal-cell__ic">
															{h.icon || '•'}
														</span>
													))}
													{list.length > 2 ? <span className="hcal-cell__more">{t.more(list.length - 2)}</span> : null}
												</>
											)}
										</span>
									) : null}
								</button>
							);
						})}
					</div>

					<section className="hcal-day" aria-live="polite">
						<header className="hcal-day__head">
							<h4>{label(picked.d)}</h4>
							<span>{picked.list.length ? t.count(picked.list.length) : ''}</span>
						</header>
						{picked.list.length ? (
							<ul className="hcal-list">
								{picked.list.map(({ h, s }) => (
									<li key={h.id}>
										<button type="button" className={`hcal-item is-${s}`} onClick={() => onEdit(h)}>
											<span className="hcal-item__time">{timeOf(h) ? fmtTime(timeOf(h), ar) : t.anyTime}</span>
											<span className="hcal-item__icon" aria-hidden>
												{h.icon || h.title.charAt(0)}
											</span>
											<bdi className="hcal-item__name">{h.title}</bdi>
											{s === 'done' ? (
												<span className="hcal-tag is-done">
													<Check size={12} strokeWidth={3} aria-hidden /> {t.done}
												</span>
											) : s === 'skip' ? (
												<span className="hcal-tag">{t.skipped}</span>
											) : s === 'missed' ? (
												<span className="hcal-tag is-missed">{t.missed}</span>
											) : timeOf(h) ? (
												<Bell size={14} aria-hidden className="hcal-item__bell" />
											) : null}
											<ChevronRight size={16} aria-hidden className="hcal-item__go" />
										</button>
									</li>
								))}
							</ul>
						) : (
							<p className="hcal-none">{t.none}</p>
						)}
					</section>
				</div>
			</div>
		</div>
	);
}
