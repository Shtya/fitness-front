'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays, dayKey, pictureOf, weekDays } from './social-lib';
import { useWords } from './parts';

const LONG = 3; // more posts than this in a day scroll in their place

/** Seven days with every post at its hour. An empty day is a button that starts a post on it. */
export default function Week({ posts, onOpen, onAdd }) {
	const { t, f, rtl } = useWords();
	const [week, setWeek] = useState(0);
	const now = useRef(null); // in a long day, the list opens at the post whose turn it is
	useEffect(() => { const slot = now.current; if (slot) slot.parentElement.scrollTop = slot.offsetTop - slot.parentElement.offsetTop - 30; }, [week]);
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
					const out = list.filter(p => p.status === 'published').length;
					const turn = today && out > 0 && list.find(p => p.status !== 'published');
					return (
						<li key={+day} className={`${today ? 'is-today' : ''} ${list.length ? '' : 'is-empty'}`}>
							<p className="so-week__day"><span>{today ? t.today : f.weekday(day)}</span><b>{f.number(day.getDate())}</b></p>
							{list.length > LONG && <p className="so-week__sum">{t.dayOut(f.number(out), f.number(list.length))}</p>}
							{list.length > 0 && <div className="so-week__list" tabIndex={list.length > LONG ? 0 : undefined} role="group" aria-label={today ? t.today : f.weekday(day)}>
								{list.map(p => (
									<button type="button" key={p.id} ref={p === turn ? now : undefined} className={`so-slot ${p.held ? 'is-held' : `is-${p.status}`}`} onClick={() => onOpen(p)} title={p.held ? t.queue.held : p.queued ? t.queue.turn : t.status[p.status]}>
										{pictureOf(p) && <img src={pictureOf(p)} alt="" />}
										<b>{f.hour(timeOf(p))}{p.status === 'published' && <Check aria-hidden />}</b>
										<span dir="auto">{p.text || t.noText}</span>
										<span className="sr-only">{p.held ? t.queue.held : p.queued ? t.queue.turn : t.status[p.status]}</span>
									</button>
								))}
							</div>}
							<button type="button" className="so-week__add" aria-label={t.addOn(today ? t.today : f.weekday(day))} onClick={() => onAdd(day)}><Plus /></button>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
