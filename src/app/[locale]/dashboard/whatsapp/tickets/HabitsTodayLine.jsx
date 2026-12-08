'use client';

/*
 * The second line of the pinned Habits row: how many habits are left today (with their icons;
 * hovering shows the list) and how long until the next one, in its own colour. Habits whose time
 * already passed today without a check are "late", never "next".
 */

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlarmClock, Check, Hourglass } from 'lucide-react';
import { activeHabits, dayState, fmtTime, normalizeRemind } from './habits-model';

export const minuteOfDay = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Today's habits in time order, with what is next (still ahead) and what is late (time passed). */
export function todayPlan(habits, today, nowMin) {
	const items = activeHabits(habits)
		.map(h => {
			const time = normalizeRemind(h.remind).time;
			return { h, s: dayState(h, today, today), time, min: time ? toMin(time) : null };
		})
		.filter(x => x.s !== 'off' && x.s !== 'rest')
		.sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999));
	const open = items.filter(x => x.s === 'open' || x.s === 'partial');
	const next = open.find(x => x.min !== null && x.min >= nowMin) || null;
	const late = open.filter(x => x.min !== null && x.min < nowMin);
	return { items, open, next, late, done: items.filter(x => x.s === 'done').length, nowMin };
}

const num = (n, ar) => n.toLocaleString(ar ? 'ar-EG' : 'en-US');

/** 80 -> "in 1h 20m" / "فاضل ١س ٢٠د"; 0 -> "now" / "دلوقتي". */
function leftShort(min, ar) {
	if (min <= 0) return ar ? 'دلوقتي' : 'now';
	const h = Math.floor(min / 60);
	const m = min % 60;
	const parts = ar ? [h ? `${num(h, ar)}س` : '', m ? `${num(m, ar)}د` : ''] : [h ? `${h}h` : '', m ? `${m}m` : ''];
	return ar ? `فاضل ${parts.filter(Boolean).join(' ')}` : `in ${parts.filter(Boolean).join(' ')}`;
}

export function TodayLine({ ar, plan }) {
	const [tip, setTip] = useState(null);
	const ref = useRef(null);
	const openN = plan.open.length;
	const total = plan.items.length;
	const allDone = !openN;
	const icons = (allDone ? plan.items : plan.open).map(x => x.h.icon).filter(Boolean);

	const show = () => {
		const r = ref.current?.getBoundingClientRect();
		if (!r) return;
		const width = 280;
		const start = ar ? r.right - width : r.left;
		const left = Math.max(8, Math.min(start, window.innerWidth - width - 8));
		const below = window.innerHeight - r.bottom > 260;
		setTip({ left, width, ...(below ? { top: r.bottom + 8 } : { bottom: window.innerHeight - r.top + 8 }) });
	};

	return (
		<span ref={ref} className="hbt-line" onPointerEnter={show} onPointerLeave={() => setTip(null)}>
			<span className={`hbt-count${allDone ? ' is-done' : ''}`}>
				{icons.length ? (
					<span className="hbt-icons" aria-hidden>
						{icons.slice(0, 3).map((ic, i) => (
							<span key={i}>{ic}</span>
						))}
					</span>
				) : null}
				{allDone ? (ar ? 'خلّصت كله 🎉' : 'All done 🎉') : ar ? `${num(openN, ar)} ${openN === 1 ? 'عادة' : 'عادات'} النهارده` : `${openN} left today`}
			</span>
			{plan.next ? (
				<span className="hbt-next" title={`${plan.next.h.title} · ${fmtTime(plan.next.time, ar)}`}>
					<Hourglass size={11} strokeWidth={2.4} aria-hidden />
					{leftShort(plan.next.min - plan.nowMin, ar)}
				</span>
			) : plan.late.length ? (
				<span className="hbt-next is-late">
					<AlarmClock size={11} strokeWidth={2.4} aria-hidden />
					{ar ? `${num(plan.late.length, ar)} فاتت` : `${plan.late.length} late`}
				</span>
			) : null}

			{tip && typeof document !== 'undefined'
				? createPortal(
						<div className="hbt-tip" role="tooltip" dir={ar ? 'rtl' : 'ltr'} style={{ position: 'fixed', left: tip.left, width: tip.width, top: tip.top, bottom: tip.bottom }}>
							<div className="hbt-tip__head">
								<strong>{ar ? 'عادات النهارده' : 'Today’s habits'}</strong>
								<span>{ar ? `${num(plan.done, ar)} من ${num(total, ar)}` : `${plan.done} of ${total} done`}</span>
							</div>
							<ul>
								{plan.items.slice(0, 8).map(({ h, s, time, min }) => {
									const late = (s === 'open' || s === 'partial') && min !== null && min < plan.nowMin;
									const isNext = plan.next?.h.id === h.id;
									return (
										<li key={h.id} className={`is-${s}${late ? ' is-late' : ''}${isNext ? ' is-next' : ''}`}>
											<span className="hbt-dot" aria-hidden>
												{s === 'done' ? <Check size={10} strokeWidth={3.4} /> : null}
											</span>
											<span className="hbt-ic" aria-hidden>
												{h.icon || '•'}
											</span>
											<bdi className="hbt-name">{h.title}</bdi>
											<span className="hbt-time">{isNext ? leftShort(min - plan.nowMin, ar) : time ? fmtTime(time, ar) : ar ? 'أي وقت' : 'Any time'}</span>
										</li>
									);
								})}
							</ul>
							{plan.items.length > 8 ? <p className="hbt-more">{ar ? `و${num(plan.items.length - 8, ar)} كمان` : `+${plan.items.length - 8} more`}</p> : null}
						</div>,
						document.body,
					)
				: null}
		</span>
	);
}
