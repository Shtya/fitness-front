'use client';

/*
 * The Habits chat (pinned at the top of the chat list). Reads like a chat with a coach:
 *  - the server's messages (feed): a morning digest and a reminder at each habit's time,
 *    repeated until it is checked off; each one can be checked or skipped right there;
 *  - "Today" at the end: every habit planned today, in time order, with its check box;
 *  - the message box adds an item: type its name, set repeat / time / remind-again with the
 *    options button beside it, send.
 * Its items (medicines, every-few-days things…) are a list of their own (useHabits('routines')),
 * separate from the tracker's habits on the empty chat screen; only these send reminders.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, CalendarDays, Hourglass, Check, ChevronLeft, ChevronRight, LayoutGrid, Plus, Send, SkipForward, SlidersHorizontal, Undo2 } from 'lucide-react';
import { GRADIENT } from '../workspace/WaConversationRow';
import { activeHabits, addDays, dayState, fmtTime, leftText, newHabit, normalizeRemind, parseDay, pause, resume, skipDay, streak, toggleDay } from './habits-model';
import { RoutineList, RoutineOptions, RoutinePopover, RoutineSheet, defaultRoutineOptions, isPausedNow, routineText, summarize } from './RoutineOptions';
import { RoutineCalendar, dueOn } from './RoutineCalendar';
import { minuteOfDay } from './HabitsTodayLine';
import { useHabits } from './use-habits';
import { markHabitsInboxRead, useHabitsInbox } from './use-habits-inbox';
import { HabitsAvatar } from './habits-chat-text';
import { playCheck } from './habits-sound';
import './habits-chat.css';

const S = {
	en: {
		title: 'Habits',
		sub: (d, n) => (n ? `${d} of ${n} done today` : 'Nothing planned today'),
		next: t => `next at ${t}`,
		today: 'Today',
		yesterday: 'Yesterday',
		todayCard: 'Today’s habits',
		anyTime: 'Any time',
		done: 'Done',
		markDone: 'Mark done',
		skip: 'Skip today',
		skipped: 'Skipped',
		missed: 'Missed',
		undo: 'Undo',
		digest: n => `Good morning ☀️ You have ${n} habit${n === 1 ? '' : 's'} today:`,
		alert: name => <>Time for {name}</>,
		alertAt: t => `It’s ${t}.`,
		reminderN: (n, of) => `Reminder ${n} of ${of}`,
		allDone: 'All done for today — well done 🎉',
		streak: n => `🔥 ${n}`,
		newPh: 'New habit… e.g. Vitamin D',
		options: 'Repeat, time and reminders',
		upcoming: 'Coming up',
		tomorrow: 'Tomorrow',
		add: 'New habit',
		all: 'All habits',
		back: 'Back to chats',
		emptyTitle: 'Your habits, as a chat',
		emptyBody: 'Medicines, things you do every day or every few days. Write one below, set when it repeats and its time with the button beside it — at that time you’ll get a notification, again until you check it off.',
		removed: 'This habit was deleted',
		calendar: 'Calendar',
		pushOff: 'Notifications are off on this device — reminders won’t reach you.',
		pushBlocked: 'Notifications are blocked for this site. Allow them from the lock icon next to the address bar.',
		pushOn: 'Turn on',
		before: (left, name) => <>{name} in {left}</>,
		beforeAt: t => `It’s at ${t} — a heads-up so you don’t forget.`,
		week: 'Next 7 days',
		openCal: 'Open the calendar',
		notice: 'Reminders for your habits arrive here at their time, and again until you check them off.',
	},
	ar: {
		title: 'العادات',
		sub: (d, n) => (n ? `خلّصت ${d} من ${n} النهارده` : 'مفيش حاجة النهارده'),
		next: t => `التالية ${t}`,
		today: 'النهارده',
		yesterday: 'امبارح',
		todayCard: 'عادات النهارده',
		anyTime: 'أي وقت',
		done: 'تمّت',
		markDone: 'علّم إنها تمّت',
		skip: 'تخطّي النهارده',
		skipped: 'اتخطّت',
		missed: 'فاتت',
		undo: 'تراجع',
		digest: n => `صباح الخير ☀️ عندك ${n} ${n === 1 ? 'عادة' : 'عادات'} النهارده:`,
		alert: name => <>حان وقت {name}</>,
		alertAt: t => `الساعة ${t}.`,
		reminderN: (n, of) => `تذكير ${n} من ${of}`,
		allDone: 'خلّصت كل عادات النهارده — عاش 🎉',
		streak: n => `🔥 ${n}`,
		newPh: 'عادة جديدة… مثلاً فيتامين د',
		options: 'التكرار والميعاد والتنبيه',
		upcoming: 'الجاي',
		tomorrow: 'بكرة',
		add: 'عادة جديدة',
		all: 'كل العادات',
		back: 'رجوع للمحادثات',
		emptyTitle: 'عاداتك على هيئة شات',
		emptyBody: 'أدوية، حاجات بتعملها كل يوم أو كل كام يوم. اكتبها تحت، وحدّد بتتكرر إمتى والساعة كام من الزرار اللي جنبها — وفي ميعادها هيوصلك إشعار، ويتكرر لحد ما تعلّم عليها.',
		removed: 'العادة دي اتمسحت',
		calendar: 'التقويم',
		pushOff: 'الإشعارات مقفولة على الجهاز ده — التنبيهات مش هتوصلك.',
		pushBlocked: 'الإشعارات ممنوعة للموقع ده. اسمح بيها من علامة القفل جنب شريط العنوان.',
		pushOn: 'شغّلها',
		before: (left, name) => <>فاضل {left} على {name}</>,
		beforeAt: t => `ميعادها الساعة ${t} — خلّي بالك.`,
		week: 'الأسبوع الجاي',
		openCal: 'افتح التقويم',
		notice: 'تنبيهات عاداتك بتوصل هنا في ميعادها، وبتتكرر لحد ما تعلّم عليها.',
	},
};

const clock = (ms, ar) => new Date(ms).toLocaleTimeString(ar ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' });
const nameOf = h => `${h?.icon ? `${h.icon} ` : ''}${h?.title || ''}`.trim();
const timeOf = h => normalizeRemind(h?.remind).time;

/** Planned today (or checked today), in reminder-time order; habits with no time last. */
function todayList(habits, today) {
	return activeHabits(habits)
		.map(h => ({ h, s: dayState(h, today, today) }))
		.filter(x => x.s !== 'off' && x.s !== 'rest')
		.sort((a, b) => (timeOf(a.h) || '99') .localeCompare(timeOf(b.h) || '99'));
}

function StateChip({ s, s2, onUndo }) {
	if (s === 'done')
		return (
			<span className="hbc-chip is-done">
				<Check size={13} strokeWidth={3} aria-hidden /> {s2.done}
				{onUndo ? (
					<button type="button" className="hbc-chip__undo" onClick={onUndo} aria-label={s2.undo} title={s2.undo}>
						<Undo2 size={12} />
					</button>
				) : null}
			</span>
		);
	if (s === 'skip')
		return (
			<span className="hbc-chip is-skip">
				{s2.skipped}
				{onUndo ? (
					<button type="button" className="hbc-chip__undo" onClick={onUndo} aria-label={s2.undo} title={s2.undo}>
						<Undo2 size={12} />
					</button>
				) : null}
			</span>
		);
	if (s === 'missed') return <span className="hbc-chip is-missed">{s2.missed}</span>;
	return null;
}

/** ✓ / skip for one habit on one day, or its state once checked. */
function Actions({ h, day, today, s2, onDone, onSkip, onClear }) {
	const s = dayState(h, day, today);
	if (s === 'done' || s === 'skip') return <StateChip s={s} s2={s2} onUndo={onClear} />;
	return (
		<div className="hbc-actions">
			<button type="button" className="hbc-btn is-done" onClick={onDone}>
				<Check size={15} strokeWidth={3} aria-hidden /> {s2.markDone}
			</button>
			{day === today ? (
				<button type="button" className="hbc-btn" onClick={onSkip}>
					<SkipForward size={14} aria-hidden /> {s2.skip}
				</button>
			) : null}
		</div>
	);
}

export default function HabitsChat({ locale = 'en', onBack, pushPermission = 'granted', enablingPush = false, onEnablePush }) {
	const ar = String(locale).toLowerCase().startsWith('ar');
	const s2 = S[ar ? 'ar' : 'en'];
	const rt = routineText(ar);
	const store = useHabits('routines');
	const inbox = useHabitsInbox();
	const { today } = store;
	const [sheet, setSheet] = useState(null); // { item } edit one
	const [listOpen, setListOpen] = useState(false);
	const [draft, setDraft] = useState('');
	// The new item's options (set from the button beside the input); reset after each send.
	const [opts, setOpts] = useState(() => defaultRoutineOptions(today));
	const [optsOpen, setOptsOpen] = useState(false);
	const optsBtnRef = useRef(null);
	const inputRef = useRef(null);
	const [fresh, setFresh] = useState('');
	const threadRef = useRef(null);
	const byId = useMemo(() => new Map(store.habits.map(h => [h.id, h])), [store.habits]);

	const list = useMemo(() => todayList(store.habits, today), [store.habits, today]);
	const doneN = list.filter(x => x.s === 'done').length;
	// Next = the first unchecked one whose time is still ahead (one that already passed is late, not next).
	const [nowMin, setNowMin] = useState(minuteOfDay);
	useEffect(() => {
		const id = window.setInterval(() => setNowMin(minuteOfDay()), 30_000);
		return () => window.clearInterval(id);
	}, []);
	const nextTime = list.filter(x => x.s === 'open').map(x => timeOf(x.h)).filter(t => t && Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) >= nowMin)[0];
	const hasHabits = store.habits.some(h => !h.deletedAt && !h.archived);
	// The next 7 days at a glance (tap one: the calendar opens on it).
	const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)).map(d => ({ d, n: dueOn(store.habits, d, today).length })), [store.habits, today]);
	const [calDay, setCalDay] = useState('');

	// Opening the chat (and anything arriving while it is open) reads it.
	useEffect(() => {
		markHabitsInboxRead();
	}, [inbox.feed.length, inbox.unread]);

	// Start at the newest message, and follow new ones.
	useEffect(() => {
		const el = threadRef.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [inbox.feed.length, store.ready]);

	const set = (id, fn) => {
		store.updateHabit(id, fn);
	};
	const done = (h, day) => {
		set(h.id, x => (x.log[day]?.s === 'done' ? x : toggleDay(x, day)));
		if (h.log?.[day]?.s !== 'done') playCheck();
		setFresh(`${h.id}|${day}`);
		navigator.vibrate?.(8);
	};
	const skip = (h, day) => set(h.id, x => skipDay(x, day));
	const clear = (h, day) =>
		set(h.id, x => {
			const log = { ...x.log };
			delete log[day];
			return { ...x, log };
		});

	// Feed grouped by day (oldest first), with a date chip before each day.
	const groups = useMemo(() => {
		const out = [];
		inbox.feed.forEach(item => {
			const last = out.at(-1);
			if (last && last.day === item.day) last.items.push(item);
			else out.push({ day: item.day, items: [item] });
		});
		return out;
	}, [inbox.feed]);
	const dayLabel = day =>
		day === today
			? s2.today
			: day === addDays(today, 1)
				? s2.tomorrow
				: day === addDays(today, -1)
				? s2.yesterday
				: parseDay(day).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' });

	// Write a name, set its options beside the input, send: it is added at once.
	const focusNew = () => {
		inputRef.current?.focus();
		setOptsOpen(true);
	};
	const submit = event => {
		event.preventDefault();
		const title = draft.trim();
		if (!title) {
			inputRef.current?.focus();
			return;
		}
		store.addHabits([newHabit({ title, ...opts }, today)]);
		setDraft('');
		setOptsOpen(false);
		setOpts(defaultRoutineOptions(today));
		requestAnimationFrame(() => {
			const el = threadRef.current;
			if (el) el.scrollTop = el.scrollHeight;
		});
	};
	const togglePause = h => set(h.id, x => (isPausedNow(x, today) ? resume(x, today) : pause(x, today)));

	const renderItem = item => {
		if (item.kind === 'digest') {
			const rows = (item.ids || []).map(id => byId.get(id)).filter(Boolean);
			return (
				<div key={item.id} className="hbc-msg">
					<div className="hbc-bubble">
						<p className="hbc-bubble__text">{s2.digest(item.ids?.length || 0)}</p>
						<ul className="hbc-digest">
							{rows.map(h => {
								const st = dayState(h, item.day, today);
								return (
									<li key={h.id} className={`hbc-digest__row is-${st}`}>
										<span className="hbc-digest__dot" data-color={h.color} aria-hidden>
											{st === 'done' ? <Check size={11} strokeWidth={3.4} /> : null}
										</span>
										<bdi className="hbc-digest__name">{nameOf(h)}</bdi>
										{timeOf(h) ? <span className="hbc-digest__time">{fmtTime(timeOf(h), ar)}</span> : null}
									</li>
								);
							})}
						</ul>
						<span className="hbc-bubble__meta">{clock(item.at, ar)}</span>
					</div>
				</div>
			);
		}
		const h = byId.get(item.habitId);
		if (item.kind === 'before')
			return (
				<div key={item.id} className="hbc-msg">
					<div className={`hbc-bubble is-alert is-before${h ? '' : ' is-gone'}`} data-color={h?.color || 'green'}>
						<p className="hbc-alert__title">
							<Hourglass size={15} aria-hidden className="hbc-alert__bell" />
							<span className="hbc-alert__text">{s2.before(leftText(item.left || 0, ar), <bdi key="n">{nameOf(h) || nameOf(item)}</bdi>)}</span>
						</p>
						<p className="hbc-bubble__text is-soft">{s2.beforeAt(fmtTime(item.time, ar))}</p>
						{h && item.day === today ? <Actions h={h} day={item.day} today={today} s2={s2} onDone={() => done(h, item.day)} onSkip={() => skip(h, item.day)} onClear={() => clear(h, item.day)} /> : null}
						<span className="hbc-bubble__meta">{clock(item.at, ar)}</span>
					</div>
				</div>
			);
		return (
			<div key={item.id} className="hbc-msg">
				<div className={`hbc-bubble is-alert${h ? '' : ' is-gone'}`} data-color={h?.color || 'green'}>
					<p className="hbc-alert__title">
						<Bell size={15} aria-hidden className="hbc-alert__bell" />
						<span className="hbc-alert__text">{s2.alert(<bdi key="n">{nameOf(h) || nameOf(item)}</bdi>)}</span>
					</p>
					<p className="hbc-bubble__text is-soft">
						{s2.alertAt(fmtTime(item.time, ar))}
						{(item.of || 1) > 1 ? <span className="hbc-alert__n"> · {s2.reminderN(item.n, item.of)}</span> : null}
					</p>
					{h ? (
						<Actions
							h={h}
							day={item.day}
							today={today}
							s2={s2}
							onDone={() => done(h, item.day)}
							onSkip={() => skip(h, item.day)}
							onClear={() => clear(h, item.day)}
						/>
					) : (
						<p className="hbc-bubble__text is-soft">{s2.removed}</p>
					)}
					<span className="hbc-bubble__meta">{clock(item.at, ar)}</span>
				</div>
			</div>
		);
	};

	return (
		<div className="hbc" dir={ar ? 'rtl' : 'ltr'}>
			<header className="hbc-head">
				<button type="button" className="hbc-iconbtn hbc-back" onClick={onBack} aria-label={s2.back}>
					{ar ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
				</button>
				<HabitsAvatar size={40} />
				<div className="hbc-head__text">
					<h2>{s2.title}</h2>
					<p>
						{s2.sub(doneN, list.length)}
						{nextTime ? ` · ${s2.next(fmtTime(nextTime, ar))}` : ''}
					</p>
				</div>
				<div className="hbc-head__tools">
					<button type="button" className="hbc-pill is-icon" onClick={() => setCalDay(today)} aria-label={s2.calendar} title={s2.calendar}>
						<CalendarDays size={17} aria-hidden />
					</button>
					<button type="button" className="hbc-pill" onClick={() => setListOpen(true)}>
						<LayoutGrid size={15} aria-hidden /> <span>{s2.all}</span>
					</button>
					<button type="button" className="hbc-pill is-primary" onClick={focusNew}>
						<Plus size={16} strokeWidth={2.4} aria-hidden /> <span>{s2.add}</span>
					</button>
				</div>
			</header>

			{hasHabits && (pushPermission === 'default' || pushPermission === 'denied') ? (
				<div className="hbc-pushbar" role="status">
					<BellOff size={16} aria-hidden />
					<span>{pushPermission === 'denied' ? s2.pushBlocked : s2.pushOff}</span>
					{pushPermission === 'default' && onEnablePush ? (
						<button type="button" className="hbc-pill is-primary" onClick={onEnablePush} disabled={enablingPush}>
							<Bell size={14} aria-hidden /> {s2.pushOn}
						</button>
					) : null}
				</div>
			) : null}
			<div className="hbc-thread" ref={threadRef}>
				<div className="hbc-thread__inner">
					{hasHabits && !groups.length ? (
						<p className="hbc-notice">
							<Bell size={13} aria-hidden /> {s2.notice}
						</p>
					) : null}
					{groups.map(g => (
						<section key={g.day} className="hbc-day" aria-label={dayLabel(g.day)}>
							<p className="hbc-date">
								<span>{dayLabel(g.day)}</span>
							</p>
							{g.items.map(renderItem)}
						</section>
					))}

					{/* Live card: today's habits, always last */}
					{hasHabits ? (
						<section className="hbc-msg is-today" aria-label={s2.todayCard}>
							{!groups.some(g => g.day === today) ? (
								<p className="hbc-date">
									<span>{s2.today}</span>
								</p>
							) : null}
							<div className="hbc-bubble is-card">
								<div className="hbc-card__head">
									<span className="hbc-card__titles">
										<span className="hbc-card__title">{s2.todayCard}</span>
										<span className="hbc-card__date">{parseDay(today).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
									</span>
									<span className="hbc-ring" style={{ '--p': list.length ? doneN / list.length : 0 }} aria-label={s2.sub(doneN, list.length)}>
										{doneN}/{list.length}
									</span>
								</div>
								<div className="hbc-week" role="group" aria-label={s2.week}>
									{week.map(({ d, n }) => (
										<button key={d} type="button" className={`hbc-week__day${d === today ? ' is-today' : ''}${n ? ' has' : ''}`} onClick={() => setCalDay(d)} title={s2.openCal}>
											<span className="hbc-week__wd">{parseDay(d).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { weekday: 'short' })}</span>
											<span className="hbc-week__num">{parseDay(d).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { day: 'numeric' })}</span>
											<span className="hbc-week__n">{n ? n.toLocaleString(ar ? 'ar-EG' : 'en-US') : '·'}</span>
										</button>
									))}
								</div>
								{list.length ? (
									<ul className="hbc-today">
										{list.map(({ h, s }) => {
											const n = streak(h, today);
											const isFresh = fresh === `${h.id}|${today}`;
											return (
												<li key={h.id} className={`hbc-today__row is-${s}${isFresh ? ' is-fresh' : ''}`} data-color={h.color}>
													<button
														type="button"
														className="hbc-check"
														role="checkbox"
														aria-checked={s === 'done'}
														aria-label={`${nameOf(h)} — ${s === 'done' ? s2.done : s2.markDone}`}
														onClick={() => (s === 'done' ? clear(h, today) : done(h, today))}
													>
														{s === 'done' ? <Check size={14} strokeWidth={3.2} /> : null}
													</button>
													<button type="button" className="hbc-today__name" onClick={() => setSheet({ item: h })} title={rt.edit}>
														<bdi className="hbc-today__label">{nameOf(h)}</bdi>
														{n > 1 ? <span className="hbc-today__streak">{s2.streak(n)}</span> : null}
													</button>
													<span className={`hbc-today__time${timeOf(h) ? '' : ' is-any'}`}>
														{timeOf(h) ? (
															<>
																<Bell size={12} aria-hidden /> {fmtTime(timeOf(h), ar)}
															</>
														) : (
															s2.anyTime
														)}
													</span>
													{s === 'skip' ? (
														<StateChip s="skip" s2={s2} onUndo={() => clear(h, today)} />
													) : s === 'open' || s === 'partial' ? (
														<button type="button" className="hbc-mini" onClick={() => skip(h, today)} title={s2.skip} aria-label={`${s2.skip}: ${nameOf(h)}`}>
															<SkipForward size={14} />
														</button>
													) : (
														<span className="hbc-mini is-placeholder" aria-hidden />
													)}
												</li>
											);
										})}
									</ul>
								) : null}
								{list.length && doneN + list.filter(x => x.s === 'skip').length === list.length ? <p className="hbc-card__done">{s2.allDone}</p> : null}
								{!list.length ? <p className="hbc-bubble__text is-soft">{s2.sub(0, 0)}</p> : null}
							</div>
						</section>
					) : store.ready ? (
						<div className="hbc-empty">
							<HabitsAvatar size={64} />
							<h3>{s2.emptyTitle}</h3>
							<p>{s2.emptyBody}</p>
							<button type="button" className="hbc-pill is-primary" onClick={focusNew}>
								<Plus size={16} strokeWidth={2.4} aria-hidden /> {s2.add}
							</button>
						</div>
					) : null}
				</div>
			</div>

			{/* Same message box as a chat: the name, its options beside it, send adds it. */}
			<form className="wa-composer hbc-composer flex shrink-0 flex-col border-0 p-2" onSubmit={submit}>
				{optsOpen ? (
					<RoutinePopover anchorRef={optsBtnRef} onClose={() => setOptsOpen(false)}>
						<RoutineOptions ar={ar} value={opts} onChange={setOpts} today={today} />
					</RoutinePopover>
				) : null}
				<div dir="ltr" className="wa-input-pill flex min-h-11 w-full min-w-0 items-center gap-1 rounded-[24px] px-1.5 py-1">
					<button
						ref={optsBtnRef}
						type="button"
						className={`wa-attach-button wa-input-action hbc-opts-btn${optsOpen ? ' is-on' : ''}`}
						onClick={() => setOptsOpen(v => !v)}
						aria-expanded={optsOpen}
						aria-label={s2.options}
						title={s2.options}
					>
						<SlidersHorizontal size={20} strokeWidth={2.1} />
					</button>
					<div className="wa-input-field" dir={ar ? 'rtl' : 'ltr'}>
						<input
							ref={inputRef}
							value={draft}
							onChange={e => setDraft(e.target.value)}
							dir="auto"
							maxLength={120}
							placeholder={s2.newPh}
							aria-label={s2.add}
							className="wa-composer-input hbc-composer__input min-h-9 min-w-0 flex-1 bg-transparent px-1.5 leading-5 outline-none"
						/>
						<button type="button" className="hbc-sum" onClick={() => setOptsOpen(v => !v)} title={s2.options}>
							{opts.icon ? <span aria-hidden>{opts.icon}</span> : <Bell size={13} aria-hidden />}
							<span>{summarize(opts, ar)}</span>
						</button>
					</div>
					<button type="submit" className="wa-send-button" style={{ background: GRADIENT }} aria-label={s2.add} disabled={!draft.trim()}>
						<Send size={17} strokeWidth={2.1} />
					</button>
				</div>
			</form>

			{sheet ? (
				<RoutineSheet
					ar={ar}
					item={sheet.item}
					today={today}
					onClose={() => setSheet(null)}
					onSave={fields => store.updateHabit(sheet.item.id, x => ({ ...x, ...fields }))}
					onDelete={() => store.removeHabit(sheet.item.id)}
					onTogglePause={() => togglePause(sheet.item)}
				/>
			) : null}
			{calDay ? (
				<RoutineCalendar
					ar={ar}
					items={store.habits}
					today={today}
					initialDay={calDay}
					onClose={() => setCalDay('')}
					onEdit={h => {
						setCalDay('');
						setSheet({ item: h });
					}}
				/>
			) : null}
			{listOpen ? <RoutineList ar={ar} items={store.habits} today={today} onClose={() => setListOpen(false)} onEdit={h => {
						setListOpen(false);
						setSheet({ item: h });
					}} /> : null}
		</div>
	);
}
