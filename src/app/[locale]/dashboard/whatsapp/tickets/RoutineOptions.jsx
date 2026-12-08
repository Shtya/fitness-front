'use client';

/*
 * The Habits chat's items (medicines, things done every few days…): the options panel that
 * sits beside the chat input (repeat / time / remind again / start / icon), the edit sheet and
 * the list of all items. Items have a habit's shape (habits-model.js) and live in their own list.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellRing, CalendarDays, Check, ChevronDown, Clock, Hourglass, Minus, Pause, Play, Plus, Repeat, Smile, Trash2, X } from 'lucide-react';
import { BEFORE_EVERY, BEFORE_HOURS, REMIND_GAPS, addDays, fmtTime, isPausedOn, isPlanned, normalizeRemind, parseDay } from './habits-model';

export const ROUTINE_ICONS = ['💊', '💉', '🩺', '💧', '🧴', '🦷', '👁️', '🏃', '🧘', '📖', '🤲', '🌱', '🧹', '📞', '⭐'];
const WEEK = [6, 0, 1, 2, 3, 4, 5]; // Sat first

const L = {
	en: {
		repeat: 'Repeats',
		daily: 'Every day',
		weekdays: 'Some days',
		interval: 'Every few days',
		every: 'Every',
		days: 'days',
		at: 'Time',
		again: 'Remind again',
		againHint: 'After its time, until you check it',
		before: 'Remind before',
		beforeHint: 'Tells you how long is left',
		beforeOff: 'Don’t remind before',
		beforeH: n => (n === 1 ? '1 hour before' : `${n} hours before`),
		beforeEvery: 'How often before',
		justOnce: 'Just once',
		thenGap: m => (m < 60 ? `then every ${m} min` : m === 60 ? 'then every hour' : `then every ${m / 60} hours`),
		sumBefore: n => `${n}h before`,
		once: 'Remind once',
		times: n => `Remind ${n} times`,
		gap: m => (m < 60 ? `every ${m} min` : m === 60 ? 'every hour' : `every ${m / 60} hours`),
		starts: 'Starts',
		today: 'Today',
		tomorrow: 'Tomorrow',
		icon: 'Icon',
		none: 'None',
		weekShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
		sumDaily: 'Every day',
		sumEvery: n => `Every ${n} days`,
		sumX: (n, m) => `×${n} / ${m < 60 ? `${m}m` : `${m / 60}h`}`,
		name: 'Name',
		namePh: 'e.g. Vitamin D, Change the filter…',
		edit: 'Edit',
		newItem: 'New habit',
		save: 'Save',
		add: 'Add',
		cancel: 'Cancel',
		del: 'Delete',
		delSure: 'Delete for good?',
		pause: 'Pause',
		resume: 'Resume',
		paused: 'Paused',
		all: 'All habits',
		empty: 'Nothing here yet — write one in the message box.',
		next: d => `Next: ${d}`,
		nextToday: 'Due today',
		done: 'Done',
	},
	ar: {
		repeat: 'التكرار',
		daily: 'كل يوم',
		weekdays: 'أيام معيّنة',
		interval: 'كل كام يوم',
		every: 'كل',
		days: 'أيام',
		at: 'الميعاد',
		again: 'تكرار التنبيه',
		againHint: 'بعد ميعادها، لحد ما تعلّم عليها',
		before: 'نبّهني قبلها',
		beforeHint: 'يقولك فاضل قد إيه عليها',
		beforeOff: 'من غير تنبيه قبلها',
		beforeH: n => (n === 1 ? 'قبلها بساعة' : n === 2 ? 'قبلها بساعتين' : `قبلها بـ${n} ${n <= 10 ? 'ساعات' : 'ساعة'}`),
		beforeEvery: 'كل قد إيه قبلها',
		justOnce: 'مرة واحدة بس',
		thenGap: m => (m < 60 ? `وبعدين كل ${m} دقيقة` : m === 60 ? 'وبعدين كل ساعة' : m === 120 ? 'وبعدين كل ساعتين' : `وبعدين كل ${m / 60} ساعات`),
		sumBefore: n => `قبلها ${n}س`,
		once: 'نبّهني مرة',
		times: n => (n === 2 ? 'نبّهني مرتين' : `نبّهني ${n} مرات`),
		gap: m => (m < 60 ? `كل ${m} دقيقة` : m === 60 ? 'كل ساعة' : m === 120 ? 'كل ساعتين' : `كل ${m / 60} ساعات`),
		starts: 'تبدأ',
		today: 'النهارده',
		tomorrow: 'بكرة',
		icon: 'الأيقونة',
		none: 'بدون',
		weekShort: ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'],
		sumDaily: 'كل يوم',
		sumEvery: n => (n === 2 ? 'كل يومين' : `كل ${n} أيام`),
		sumX: (n, m) => `×${n} / ${m < 60 ? `${m}د` : `${m / 60}س`}`,
		name: 'الاسم',
		namePh: 'مثلاً فيتامين د، تغيير الفلتر…',
		edit: 'تعديل',
		newItem: 'عادة جديدة',
		save: 'حفظ',
		add: 'إضافة',
		cancel: 'إلغاء',
		del: 'حذف',
		delSure: 'تحذفها نهائي؟',
		pause: 'إيقاف مؤقت',
		resume: 'استئناف',
		paused: 'متوقفة',
		all: 'كل العادات',
		empty: 'مفيش حاجة لسه — اكتب واحدة في خانة الرسالة.',
		next: d => `الجاية: ${d}`,
		nextToday: 'النهارده',
		done: 'تمّ',
	},
};
export const routineText = ar => L[ar ? 'ar' : 'en'];

const pad = n => String(n).padStart(2, '0');

/** Options for a new item: every day, a reminder at the next full hour, once. */
export function defaultRoutineOptions(today) {
	const hour = (new Date().getHours() + 1) % 24;
	return {
		icon: '',
		color: 'green',
		schedule: { type: 'daily', days: [], every: 2 },
		remind: { time: `${pad(hour)}:00`, times: 1, gap: 30, before: { hours: 0, every: 0 } },
		start: today,
	};
}

export function optionsOf(h) {
	return {
		icon: h.icon || '',
		color: h.color || 'green',
		schedule: { type: h.schedule?.type || 'daily', days: h.schedule?.days || [], every: h.schedule?.every || 2 },
		remind: normalizeRemind(h.remind),
		start: h.start,
	};
}

/** "Every 2 days · 9:00 AM · ×2 / 30m" */
export function summarize(o, ar) {
	const t = routineText(ar);
	const s = o.schedule || {};
	const r = normalizeRemind(o.remind);
	const rep =
		s.type === 'interval'
			? t.sumEvery(s.every)
			: s.type === 'weekdays' && s.days?.length
				? WEEK.filter(d => s.days.includes(d))
						.map(d => t.weekShort[d])
						.join(ar ? '، ' : ', ')
				: t.sumDaily;
	return [rep, r.time ? fmtTime(r.time, ar) : '', r.time && r.before.hours ? t.sumBefore(r.before.hours) : '', r.time && r.times > 1 ? t.sumX(r.times, r.gap) : ''].filter(Boolean).join(' · ');
}

/** The next day (from today) the item is due, or '' when none in the next 400 days. */
export function nextDue(h, today) {
	for (let i = 0, d = today; i < 400; i += 1, d = addDays(d, 1)) {
		if (isPlanned(h, d) && !isPausedOn(h, d) && !(d === today && h.log?.[d])) return d;
	}
	return '';
}

export const isPausedNow = (h, today) => (h.pauses || []).some(p => !p.to && today >= p.from);

function Stepper({ value, min, max, onChange, label }) {
	return (
		<span className="rto-step" role="group" aria-label={label}>
			<button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="−">
				<Minus size={14} />
			</button>
			<output>{value}</output>
			<button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="+">
				<Plus size={14} />
			</button>
		</span>
	);
}

/**
 * A dropdown drawn by us (not the browser's <select>): a button, and a list opened on <body>
 * beside it so a scrolling panel never clips it. Arrow keys, Enter and Escape work; the list
 * carries data-rto-menu so the composer popover does not treat a click in it as "outside".
 */
export function Dropdown({ value, options, onChange, label, dir }) {
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const [box, setBox] = useState(null);
	const btnRef = useRef(null);
	const listRef = useRef(null);
	const current = options.find(o => o.value === value) || options[0];

	const place = () => {
		const r = btnRef.current?.getBoundingClientRect();
		if (!r) return;
		const below = window.innerHeight - r.bottom;
		const height = Math.min(options.length * 40 + 10, 280);
		const width = Math.max(r.width, 180);
		// line the list up with the button's start edge (right edge in Arabic), kept on screen
		const start = dir === 'rtl' ? r.right - width : r.left;
		const left = Math.max(8, Math.min(start, window.innerWidth - width - 8));
		setBox({ left, width, ...(below < height + 12 && r.top > below ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
	};
	const show = () => {
		place();
		setActive(Math.max(0, options.findIndex(o => o.value === value)));
		setOpen(true);
	};
	const pick = o => {
		onChange(o.value);
		setOpen(false);
		btnRef.current?.focus();
	};
	useEffect(() => {
		if (!open) return undefined;
		const down = e => {
			if (btnRef.current?.contains(e.target) || listRef.current?.contains(e.target)) return;
			setOpen(false);
		};
		const away = () => setOpen(false);
		document.addEventListener('pointerdown', down, true);
		window.addEventListener('resize', away);
		window.addEventListener('scroll', place, true);
		return () => {
			document.removeEventListener('pointerdown', down, true);
			window.removeEventListener('resize', away);
			window.removeEventListener('scroll', place, true);
		};
	}, [open]); // eslint-disable-line react-hooks/exhaustive-deps
	useEffect(() => {
		if (open) listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
	}, [open, active]);

	const onKey = e => {
		if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
			e.preventDefault();
			show();
			return;
		}
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			setOpen(false);
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			setActive(i => Math.min(options.length - 1, i + 1));
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			setActive(i => Math.max(0, i - 1));
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			pick(options[active]);
		} else if (e.key === 'Tab') setOpen(false);
	};

	return (
		<>
			<button
				ref={btnRef}
				type="button"
				className={`rto-dd${open ? ' is-open' : ''}`}
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-label={label ? `${label}: ${current?.label}` : undefined}
				onClick={() => (open ? setOpen(false) : show())}
				onKeyDown={onKey}
			>
				<span className="rto-dd__value">{current?.label}</span>
				<ChevronDown size={16} className="rto-dd__chev" aria-hidden />
			</button>
			{open && box && typeof document !== 'undefined'
				? createPortal(
						<ul ref={listRef} className="rto-dd__menu" role="listbox" aria-label={label} data-rto-menu="" dir={dir} style={{ position: 'fixed', left: box.left, minWidth: box.width, top: box.top, bottom: box.bottom }}>
							{options.map((o, i) => {
								const on = o.value === value;
								return (
									<li
										key={o.value}
										role="option"
										aria-selected={on}
										data-active={i === active}
										className={`rto-dd__opt${on ? ' is-on' : ''}${i === active ? ' is-active' : ''}`}
										onPointerEnter={() => setActive(i)}
										onClick={() => pick(o)}
									>
										<span>{o.label}</span>
										{on ? <Check size={15} strokeWidth={2.6} aria-hidden /> : null}
									</li>
								);
							})}
						</ul>,
						document.body,
					)
				: null}
		</>
	);
}

/** Clicking anywhere on our field box opens the browser's own time/date picker. */
function openPicker(e) {
	const input = e.currentTarget.querySelector('input');
	if (!input) return;
	try {
		input.showPicker?.();
	} catch {
		/* not allowed here: the input still takes typing */
	}
}

/** One row of the panel: icon + label on one side, the control on the other. */
function Row({ icon: Icon, label, hint, children, wide = false }) {
	return (
		<div className={`rto-row${wide ? ' is-wide' : ''}`}>
			<span className="rto-row__label">
				<span className="rto-row__icon" aria-hidden>
					<Icon size={15} strokeWidth={2.2} />
				</span>
				<span className="rto-row__text">
					{label}
					{hint ? <small>{hint}</small> : null}
				</span>
			</span>
			<div className="rto-row__control">{children}</div>
		</div>
	);
}

/** The options themselves (used in the composer popover and the edit sheet). */
export function RoutineOptions({ ar, value, onChange, today }) {
	const t = routineText(ar);
	const o = value;
	const dir = ar ? 'rtl' : 'ltr';
	const set = patch => onChange({ ...o, ...patch });
	const setS = patch => onChange({ ...o, schedule: { ...o.schedule, ...patch } });
	const setR = patch => onChange({ ...o, remind: { ...o.remind, ...patch } });
	const startChoice = o.start === today ? 'today' : o.start === addDays(today, 1) ? 'tomorrow' : 'date';
	return (
		<div className="rto" dir={dir}>
			<div className="rto-card">
				<Row icon={Repeat} label={t.repeat} wide>
					<div className="rto-seg" role="radiogroup" aria-label={t.repeat}>
						{['daily', 'weekdays', 'interval'].map(id => (
							<button key={id} type="button" role="radio" aria-checked={o.schedule.type === id} className={o.schedule.type === id ? 'is-on' : ''} onClick={() => setS(id === 'weekdays' && !o.schedule.days.length ? { type: id, days: [parseDay(o.start || today).getDay()] } : { type: id })}>
								{t[id]}
							</button>
						))}
					</div>
					{o.schedule.type === 'weekdays' ? (
						<div className="rto-days">
							{WEEK.map(d => {
								const on = o.schedule.days.includes(d);
								return (
									<button key={d} type="button" aria-pressed={on} className={on ? 'is-on' : ''} onClick={() => setS({ days: on ? o.schedule.days.filter(x => x !== d) : [...o.schedule.days, d] })}>
										{t.weekShort[d]}
									</button>
								);
							})}
						</div>
					) : o.schedule.type === 'interval' ? (
						<div className="rto-inline">
							<span>{t.every}</span>
							<Stepper value={o.schedule.every} min={2} max={30} onChange={v => setS({ every: v })} label={t.interval} />
							<span>{t.days}</span>
						</div>
					) : null}
				</Row>
			</div>

			<div className="rto-card">
				<Row icon={Clock} label={t.at}>
					<label className="rto-time" onClick={openPicker}>
						<Clock size={16} aria-hidden className="rto-time__icon" />
						<input type="time" value={o.remind.time || ''} onChange={e => e.target.value && setR({ time: e.target.value })} aria-label={t.at} />
					</label>
				</Row>
			</div>

			<div className="rto-grid">
				<div className="rto-card">
					<Row icon={Hourglass} label={t.before} hint={t.beforeHint} wide>
						<div className="rto-inline is-wrap">
							<Dropdown
								dir={dir}
								label={t.before}
								value={o.remind.before.hours}
								onChange={v => setR({ before: { hours: v, every: v && o.remind.before.every < v * 60 ? o.remind.before.every : 0 } })}
								options={BEFORE_HOURS.map(n => ({ value: n, label: n ? t.beforeH(n) : t.beforeOff }))}
							/>
							{o.remind.before.hours ? (
								<Dropdown
									dir={dir}
									label={t.beforeEvery}
									value={o.remind.before.every}
									onChange={v => setR({ before: { ...o.remind.before, every: v } })}
									options={BEFORE_EVERY.filter(m => m < o.remind.before.hours * 60).map(m => ({ value: m, label: m ? t.thenGap(m) : t.justOnce }))}
								/>
							) : null}
						</div>
					</Row>
				</div>
				<div className="rto-card">
					<Row icon={BellRing} label={t.again} hint={t.againHint} wide>
						<div className="rto-inline is-wrap">
							<Dropdown
								dir={dir}
								label={t.again}
								value={o.remind.times}
								onChange={v => setR({ times: v })}
								options={[1, 2, 3, 4, 5].map(n => ({ value: n, label: n === 1 ? t.once : t.times(n) }))}
							/>
							{o.remind.times > 1 ? <Dropdown dir={dir} label={t.gap(o.remind.gap)} value={o.remind.gap} onChange={v => setR({ gap: v })} options={REMIND_GAPS.map(m => ({ value: m, label: t.gap(m) }))} /> : null}
						</div>
					</Row>
				</div>
			</div>

			<div className="rto-card">
				<Row icon={CalendarDays} label={t.starts}>
					<div className="rto-inline is-wrap">
						<div className="rto-seg is-small" role="radiogroup" aria-label={t.starts}>
							<button type="button" role="radio" aria-checked={startChoice === 'today'} className={startChoice === 'today' ? 'is-on' : ''} onClick={() => set({ start: today })}>
								{t.today}
							</button>
							<button type="button" role="radio" aria-checked={startChoice === 'tomorrow'} className={startChoice === 'tomorrow' ? 'is-on' : ''} onClick={() => set({ start: addDays(today, 1) })}>
								{t.tomorrow}
							</button>
						</div>
						<label className={`rto-time is-date${startChoice === 'date' ? ' is-on' : ''}`} onClick={openPicker}>
							<CalendarDays size={15} aria-hidden className="rto-time__icon" />
							<input type="date" value={o.start} onChange={e => e.target.value && set({ start: e.target.value })} aria-label={t.starts} />
						</label>
					</div>
				</Row>
			</div>

			<div className="rto-card">
				<Row icon={Smile} label={t.icon} wide>
					<div className="rto-icons" role="radiogroup" aria-label={t.icon}>
						<button type="button" role="radio" aria-checked={!o.icon} className={!o.icon ? 'is-on' : ''} onClick={() => set({ icon: '' })} title={t.none} aria-label={t.none}>
							<X size={15} />
						</button>
						{ROUTINE_ICONS.map(ic => (
							<button key={ic} type="button" role="radio" aria-checked={o.icon === ic} className={o.icon === ic ? 'is-on' : ''} onClick={() => set({ icon: ic })}>
								{ic}
							</button>
						))}
					</div>
				</Row>
			</div>
		</div>
	);
}

export function useEscape(onClose) {
	useEffect(() => {
		// an open dropdown list handles its own Escape (and marks it handled): close only the list
		const esc = e => e.key === 'Escape' && !e.defaultPrevented && onClose();
		document.addEventListener('keydown', esc);
		return () => document.removeEventListener('keydown', esc);
	}, [onClose]);
}

/** Edit one item: name + the same options, delete, pause. */
export function RoutineSheet({ ar, item, today, onSave, onDelete, onTogglePause, onClose }) {
	const t = routineText(ar);
	const [title, setTitle] = useState(item?.title || '');
	const [o, setO] = useState(() => (item ? optionsOf(item) : defaultRoutineOptions(today)));
	const [sure, setSure] = useState(false);
	useEscape(onClose);
	const paused = item ? isPausedNow(item, today) : false;
	const submit = e => {
		e.preventDefault();
		if (!title.trim()) return;
		onSave({ title: title.trim(), ...o });
		onClose();
	};
	return (
		<div className="rto-scrim" role="presentation" onPointerDown={e => e.target === e.currentTarget && onClose()}>
			<form className="rto-sheet" role="dialog" aria-modal="true" aria-label={item ? t.edit : t.newItem} onSubmit={submit} dir={ar ? 'rtl' : 'ltr'}>
				<header className="rto-sheet__head">
					<span className="rto-sheet__icon" data-color={o.color}>
						{o.icon || title.trim().charAt(0) || '✓'}
					</span>
					<h3>{item ? t.edit : t.newItem}</h3>
					<button type="button" className="rto-x" onClick={onClose} aria-label={t.cancel}>
						<X size={18} />
					</button>
				</header>
				<div className="rto-sheet__body">
					<label className="rto-sec">
						<span className="rto-label">{t.name}</span>
						<input className="rto-name" autoFocus dir="auto" maxLength={120} value={title} placeholder={t.namePh} onChange={e => setTitle(e.target.value)} />
					</label>
					<RoutineOptions ar={ar} value={o} onChange={setO} today={today} />
				</div>
				<footer className="rto-sheet__foot">
					{item ? (
						<>
							<button type="button" className={`rto-btn is-danger${sure ? ' is-sure' : ''}`} onClick={() => (sure ? (onDelete(), onClose()) : setSure(true))}>
								<Trash2 size={15} aria-hidden /> {sure ? t.delSure : t.del}
							</button>
							<button type="button" className="rto-btn" onClick={() => (onTogglePause(), onClose())}>
								{paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />} {paused ? t.resume : t.pause}
							</button>
						</>
					) : null}
					<span className="rto-spacer" />
					<button type="button" className="rto-btn" onClick={onClose}>
						{t.cancel}
					</button>
					<button type="submit" className="rto-btn is-primary" disabled={!title.trim()}>
						<Check size={15} aria-hidden /> {item ? t.save : t.add}
					</button>
				</footer>
			</form>
		</div>
	);
}

/** Every item, with its schedule and when it is next due. */
export function RoutineList({ ar, items, today, onEdit, onClose }) {
	const t = routineText(ar);
	useEscape(onClose);
	const rows = useMemo(
		() =>
			items
				.filter(h => !h.deletedAt && !h.archived)
				.map(h => ({ h, next: nextDue(h, today), paused: isPausedNow(h, today) }))
				.sort((a, b) => (a.paused - b.paused) || (a.next || '9').localeCompare(b.next || '9') || (normalizeRemind(a.h.remind).time || '99').localeCompare(normalizeRemind(b.h.remind).time || '99')),
		[items, today],
	);
	const fmtDay = d => (d === today ? t.nextToday : d === addDays(today, 1) ? t.tomorrow : parseDay(d).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short' }));
	return (
		<div className="rto-scrim" role="presentation" onPointerDown={e => e.target === e.currentTarget && onClose()}>
			<div className="rto-sheet is-list" role="dialog" aria-modal="true" aria-label={t.all} dir={ar ? 'rtl' : 'ltr'}>
				<header className="rto-sheet__head">
					<h3>{t.all}</h3>
					<span className="rto-count">{rows.length}</span>
					<button type="button" className="rto-x" onClick={onClose} aria-label={t.cancel}>
						<X size={18} />
					</button>
				</header>
				<div className="rto-sheet__body is-list">
					{rows.length ? (
						<ul className="rto-list">
							{rows.map(({ h, next, paused }) => (
								<li key={h.id}>
									<button type="button" className={`rto-item${paused ? ' is-paused' : ''}`} onClick={() => onEdit(h)} data-color={h.color}>
										<span className="rto-item__icon">{h.icon || h.title.charAt(0)}</span>
										<span className="rto-item__text">
											<bdi className="rto-item__title">{h.title}</bdi>
											<span className="rto-item__sum">{summarize(optionsOf(h), ar)}</span>
										</span>
										<span className={`rto-item__next${next === today && !paused ? ' is-today' : ''}`}>{paused ? t.paused : next ? (next === today ? t.nextToday : t.next(fmtDay(next))) : ''}</span>
									</button>
								</li>
							))}
						</ul>
					) : (
						<p className="rto-empty">{t.empty}</p>
					)}
				</div>
			</div>
		</div>
	);
}

/** Popover above the composer: closes on outside click / Escape. */
export function RoutinePopover({ children, onClose, anchorRef }) {
	const ref = useRef(null);
	useEscape(onClose);
	useEffect(() => {
		const down = e => {
			if (ref.current?.contains(e.target) || anchorRef?.current?.contains(e.target) || e.target.closest?.('[data-rto-menu]')) return;
			onClose();
		};
		document.addEventListener('pointerdown', down);
		return () => document.removeEventListener('pointerdown', down);
	}, [onClose, anchorRef]);
	return (
		<div className="rto-pop" ref={ref} role="dialog">
			{children}
		</div>
	);
}
