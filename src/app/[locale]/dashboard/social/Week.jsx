'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays, dayKey, pictureOf, weekDays } from './social-lib';
import { useWords } from './parts';

/** Seven days with every post at its hour. An empty day is a button that starts a post on it. */
export default function Week({ posts, onOpen, onAdd }) {
	const { t, f, rtl } = useWords();
	const [week, setWeek] = useState(0);
	const days = weekDays(week);
	const timeOf = p => p.publishedAt || p.scheduledAt;
	const byDay = {};
	for (const p of posts) if (timeOf(p) && (p.status !== 'draft' || p.held)) (byDay[dayKey(timeOf(p))] ||= []).push(p);
	const end = addDays(days[6], 1);
	const later = posts.filter(p => p.status === 'scheduled' && new Date(p.scheduledAt) >= end).length;
	const Prev = rtl ? ChevronRight : ChevronLeft;
	const Next = rtl ? ChevronLeft : ChevronRight;
	return (
		<section className="so-week" aria-label={t.week}>
			<header>
				<h2>{week ? `${f.date(days[0])} – ${f.date(days[6])}` : t.thisWeek}</h2>
				{later > 0 && <button type="button" className="so-text" onClick={() => setWeek(week + 1)}>{t.later(later)}</button>}
				<button type="button" className="so-icon" aria-label={t.prevWeek} disabled={!week} onClick={() => setWeek(week - 1)}><Prev /></button>
				<button type="button" className="so-icon" aria-label={t.nextWeek} onClick={() => setWeek(week + 1)}><Next /></button>
			</header>
			<ol>
				{days.map((day, i) => {
					const list = (byDay[dayKey(day)] || []).sort((a, b) => new Date(timeOf(a)) - new Date(timeOf(b)));
					const today = !week && !i;
					return (
						<li key={+day} className={`${today ? 'is-today' : ''} ${list.length ? '' : 'is-empty'}`}>
							<p className="so-week__day"><span>{today ? t.today : f.weekday(day)}</span><b>{f.number(day.getDate())}</b></p>
							<div className="so-week__list">
								{list.map(p => (
									<button type="button" key={p.id} className={`so-slot ${p.held ? 'is-held' : `is-${p.status}`}`} onClick={() => onOpen(p)} title={p.held ? t.queue.held : t.status[p.status]}>
										{pictureOf(p) && <img src={pictureOf(p)} alt="" />}
										<b>{f.hour(timeOf(p))}</b>
										<span dir="auto">{p.text || t.noText}</span>
										<span className="sr-only">{p.held ? t.queue.held : t.status[p.status]}</span>
									</button>
								))}
								<button type="button" className="so-week__add" aria-label={t.addOn(today ? t.today : f.weekday(day))} onClick={() => onAdd(day)}><Plus /></button>
							</div>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
