'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
	ArrowRight,
	Bookmark,
	BookOpen,
	Check,
	CheckCheck,
	ChevronLeft,
	ChevronRight,
	Flame,
	Moon,
	Plus,
	RotateCcw,
	Sunrise,
	Sunset,
	Trash2,
	X,
} from 'lucide-react';
import { ADHKAR_SECTIONS, getSectionItems } from './adhkar/adhkar-data';
import {
	loadCustomDuas,
	loadFavorites,
	loadProgress,
	saveCustomDuas,
	saveFavorites,
	saveProgress,
	todayYmd,
} from './adhkar/adhkar-storage';
import './adhkar/adhkar.css';

const TEXT_FONT_HREF = 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Noto+Naskh+Arabic:wght@400;500;600&display=swap';
const AUTO_ADVANCE_MS = 650;
const STREAK_LOOKBACK = 14;
const WEEK_DAYS = 7;

const DAY_ORDER = ['morning', 'evening', 'sleep'];
const SECTION_ICONS = { morning: Sunrise, evening: Sunset, sleep: Moon, custom: Bookmark };
const BUILT_IN = ADHKAR_SECTIONS.filter(section => section.id !== 'custom').flatMap(section => section.items);

function uid() {
	return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function resolveUserId() {
	if (typeof window === 'undefined') return 'anonymous';
	try {
		const raw = window.localStorage.getItem('user') || window.localStorage.getItem('impersonated_user');
		const user = raw ? JSON.parse(raw) : null;
		return String(user?.id || '').trim() || 'anonymous';
	} catch {
		return 'anonymous';
	}
}

/** Loads the Amiri face for the dhikr text once, only while this tab is used. */
function useTextFont() {
	useEffect(() => {
		if (document.querySelector(`link[data-adk-font][href="${TEXT_FONT_HREF}"]`)) return;
		const link = document.createElement('link');
		link.rel = 'stylesheet';
		link.href = TEXT_FONT_HREF;
		link.dataset.adkFont = '';
		document.head.appendChild(link);
	}, []);
}

/** Hour of the day in Cairo with minutes as a fraction (13.5 = 1:30 pm). */
function cairoHour() {
	try {
		const parts = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Cairo' }).formatToParts(new Date());
		const read = type => Number(parts.find(p => p.type === type)?.value) || 0;
		return read('hour') + read('minute') / 60;
	} catch {
		return new Date().getHours();
	}
}

/*
 * The sky's day runs from 3 am to 3 am, the same day the sections follow.
 * The sun's path is one wave: above the horizon by day, below it at night.
 */
const DAY_START = 3;
const STATION_HOUR = { morning: 6.6, evening: 17, sleep: 22.6 };
const skyX = hour => (((hour - DAY_START + 24) % 24) / 24) * 100;
const HORIZON = 42;
const skyY = hour => HORIZON + 27 * Math.cos((hour / 24) * 2 * Math.PI);
const SUN_PATH = Array.from({ length: 49 }, (_, i) => {
	const hour = DAY_START + i / 2;
	return `${i ? 'L' : 'M'}${((i / 48) * 100).toFixed(2)} ${skyY(hour).toFixed(2)}`;
}).join(' ');

/** Morning until mid-afternoon, evening until late night, then sleep. */
function sectionForHour(hour) {
	if (hour >= 3 && hour < 15) return 'morning';
	if (hour >= 15 && hour < 22) return 'evening';
	return 'sleep';
}

function shiftYmd(ymd, days) {
	const d = new Date(`${ymd}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

function hijriToday(ar) {
	try {
		return new Intl.DateTimeFormat(ar ? 'ar-EG-u-ca-islamic-umalqura-nu-latn' : 'en-u-ca-islamic-umalqura', {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			timeZone: 'Africa/Cairo',
		}).format(new Date());
	} catch {
		return '';
	}
}

const prefersReducedMotion = () =>
	typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const isDone = (item, progress) => (Number(progress[item.id]) || 0) >= (Number(item.count) || 1);

const MORNING = ADHKAR_SECTIONS.find(s => s.id === 'morning').items;
const EVENING = ADHKAR_SECTIONS.find(s => s.id === 'evening').items;
const dayComplete = progress => MORNING.every(i => isDone(i, progress)) || EVENING.every(i => isDone(i, progress));

/** Days in a row (ending today or yesterday) on which morning or evening adhkar were completed. */
function computeStreak(userId, todayProgress) {
	const today = todayYmd();
	let streak = 0;
	for (let back = 0; back < STREAK_LOOKBACK; back += 1) {
		const progress = back === 0 ? todayProgress : loadProgress(userId, shiftYmd(today, -back));
		if (dayComplete(progress)) streak += 1;
		else if (back === 0) continue; // today not finished yet doesn't break the chain
		else break;
	}
	return streak;
}

/** Completed adhkar per day for the last week (oldest first), from saved progress. */
function computeWeek(userId, todayProgress, allItems) {
	const today = todayYmd();
	return Array.from({ length: WEEK_DAYS }, (_, i) => {
		const back = WEEK_DAYS - 1 - i;
		const day = shiftYmd(today, -back);
		const progress = back === 0 ? todayProgress : loadProgress(userId, day);
		return { day, today: back === 0, full: dayComplete(progress), done: allItems.filter(item => isDone(item, progress)).length };
	});
}

function repeatLabel(count, ar, fmt) {
	if (!ar) return count === 1 ? 'Once' : `${fmt(count)} times`;
	if (count === 1) return 'مرة واحدة';
	if (count === 2) return 'مرتان';
	if (count <= 10) return `${fmt(count)} مرات`;
	return `${fmt(count)} مرة`;
}

function adhkarWord(n, ar, fmt) {
	if (!ar) return `${n} ${n === 1 ? 'dhikr' : 'adhkar'}`;
	if (n === 1) return 'ذكر واحد';
	if (n === 2) return 'ذكران';
	if (n <= 10) return `${fmt(n)} أذكار`;
	return `${fmt(n)} ذكرًا`;
}

/**
 * «أذكاري»: a home screen (sections + your stats) and a full-screen reader for one section at a time.
 * Progress, bookmarks and personal duas persist in localStorage (per user, Cairo day).
 */
export default function WhatsAppAdhkarTab({ locale = 'ar', onExit }) {
	const ar = String(locale).toLowerCase().startsWith('ar');
	const userId = useMemo(() => resolveUserId(), []);
	useTextFont();

	const nf = useMemo(() => new Intl.NumberFormat(ar ? 'ar-EG-u-nu-latn' : 'en-US'), [ar]);
	const fmt = useCallback(n => nf.format(n), [nf]);
	const hour = useMemo(() => cairoHour(), []);
	const suggested = useMemo(() => sectionForHour(hour), [hour]);

	const [openId, setOpenId] = useState(null);
	const [picked, setPicked] = useState(null);
	const [showSaved, setShowSaved] = useState(false);
	const [page, setPage] = useState(0);
	const [dir, setDir] = useState(1);
	const [finished, setFinished] = useState(false);
	const [armedDelete, setArmedDelete] = useState(false);
	const [custom, setCustom] = useState(() => loadCustomDuas(userId));
	const [progress, setProgress] = useState(() => loadProgress(userId));
	const [favorites, setFavorites] = useState(() => loadFavorites(userId));
	const [composerOpen, setComposerOpen] = useState(false);
	const [draftText, setDraftText] = useState('');
	const [draftCount, setDraftCount] = useState('1');
	const [draftNote, setDraftNote] = useState('');
	const [mounted, setMounted] = useState(false);
	const advanceTimer = useRef(0);
	const returnFocus = useRef(null);
	const swipeStart = useRef(null);

	useEffect(() => setMounted(true), []);
	useEffect(() => saveCustomDuas(userId, custom), [userId, custom]);
	useEffect(() => saveProgress(userId, progress), [userId, progress]);
	useEffect(() => saveFavorites(userId, favorites), [userId, favorites]);
	useEffect(() => () => window.clearTimeout(advanceTimer.current), []);

	// Saved = your own duas + adhkar you bookmarked in the other sections.
	const savedItems = useMemo(
		() => [...getSectionItems('custom', custom), ...BUILT_IN.filter(item => favorites.has(item.id))],
		[custom, favorites],
	);
	const itemsFor = useCallback(id => (id === 'custom' ? savedItems : getSectionItems(id, custom)), [savedItems, custom]);
	const items = openId ? itemsFor(openId) : [];
	const safePage = items.length ? Math.min(page, items.length - 1) : 0;
	const current = items[safePage] || null;

	const sectionStats = useMemo(
		() =>
			Object.fromEntries(
				ADHKAR_SECTIONS.map(section => {
					const list = itemsFor(section.id);
					return [section.id, { total: list.length, done: list.filter(item => isDone(item, progress)).length }];
				}),
			),
		[itemsFor, progress],
	);
	const allItems = useMemo(() => [...BUILT_IN, ...custom], [custom]);
	const streak = useMemo(() => computeStreak(userId, progress), [userId, progress]);
	const week = useMemo(() => computeWeek(userId, progress, allItems), [userId, progress, allItems]);
	const hijri = useMemo(() => hijriToday(ar), [ar]);
	const dayFmt = useMemo(() => new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', { weekday: ar ? 'long' : 'short', timeZone: 'UTC' }), [ar]);

	const sectionName = id => {
		if (id === 'custom') return ar ? 'المحفوظ' : 'Saved';
		const label = ar ? ADHKAR_SECTIONS.find(s => s.id === id)?.labelAr : ADHKAR_SECTIONS.find(s => s.id === id)?.labelEn;
		return ar ? `أذكار ${label}` : `${label} adhkar`;
	};

	const openSection = (id, at = -1) => {
		window.clearTimeout(advanceTimer.current);
		returnFocus.current = document.activeElement;
		const list = itemsFor(id);
		const firstOpen = list.findIndex(item => !isDone(item, progress));
		setOpenId(id);
		setDir(1);
		setPage(at >= 0 ? at : Math.max(0, firstOpen));
		setFinished(at < 0 && list.length > 0 && firstOpen < 0);
		setArmedDelete(false);
	};

	const closeReader = useCallback(() => {
		window.clearTimeout(advanceTimer.current);
		setOpenId(null);
		setFinished(false);
		const el = returnFocus.current;
		if (el instanceof HTMLElement && el.isConnected) window.setTimeout(() => el.focus({ preventScroll: true }), 0);
	}, []);

	const goTo = useCallback(
		next => {
			window.clearTimeout(advanceTimer.current);
			setDir(next >= safePage ? 1 : -1);
			setPage(Math.max(0, Math.min(items.length - 1, next)));
			setArmedDelete(false);
			setFinished(false);
		},
		[safePage, items.length],
	);

	/** Horizontal finger swipe: left = next, right = previous (same as arrow keys in AR/EN). */
	const onReaderPointerDown = useCallback(event => {
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.target?.closest?.('button, a, input, textarea, select')) return;
		swipeStart.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
	}, []);

	const onReaderPointerUp = useCallback(
		event => {
			const start = swipeStart.current;
			swipeStart.current = null;
			if (!start || start.id !== event.pointerId || finished || !items.length) return;
			const dx = event.clientX - start.x;
			const dy = event.clientY - start.y;
			if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
			if (dx < 0) goTo(safePage + 1);
			else goTo(safePage - 1);
		},
		[finished, items.length, goTo, safePage],
	);

	const onReaderPointerCancel = useCallback(() => {
		swipeStart.current = null;
	}, []);

	/** Records `count` for the open dhikr; once it is complete, moves on gently to the next unfinished one. */
	const record = useCallback(
		count => {
			if (!current) return;
			const target = Number(current.count) || 1;
			if ((Number(progress[current.id]) || 0) >= target) return;
			const next = { ...progress, [current.id]: Math.min(count, target) };
			setProgress(next);
			if (count < target) return;
			window.clearTimeout(advanceTimer.current);
			advanceTimer.current = window.setTimeout(() => {
				const after = items.findIndex((item, i) => i > safePage && !isDone(item, next));
				const open = after >= 0 ? after : items.findIndex(item => !isDone(item, next));
				if (open < 0) {
					setFinished(true);
					return;
				}
				setDir(1);
				setPage(open);
			}, prefersReducedMotion() ? 0 : AUTO_ADVANCE_MS);
		},
		[current, progress, items, safePage],
	);
	const bump = useCallback(() => {
		if (current) record((Number(progress[current.id]) || 0) + 1);
	}, [current, progress, record]);

	const toggleSaved = id => {
		window.clearTimeout(advanceTimer.current);
		setFavorites(prev => {
			const next = new Set(prev);
			if (!next.delete(id)) next.add(id);
			return next;
		});
	};

	const resetItem = () => {
		if (!current) return;
		setProgress(prev => {
			const next = { ...prev };
			delete next[current.id];
			return next;
		});
	};

	const resetSection = () => {
		setProgress(prev => {
			const next = { ...prev };
			for (const item of items) delete next[item.id];
			return next;
		});
		setFinished(false);
		setDir(-1);
		setPage(0);
	};

	const removeCustom = id => {
		setCustom(prev => prev.filter(item => item.id !== id));
		setProgress(prev => {
			const next = { ...prev };
			delete next[id];
			return next;
		});
		setFavorites(prev => {
			const next = new Set(prev);
			next.delete(id);
			return next;
		});
		setArmedDelete(false);
		setPage(p => Math.max(0, p - 1));
	};

	const addCustom = event => {
		event.preventDefault();
		const text = draftText.trim();
		if (!text) return;
		const count = Math.max(1, Math.min(999, Number(draftCount) || 1));
		const note = draftNote.trim();
		const item = {
			id: uid(),
			text,
			count,
			benefit: note || 'دعاء حفظته لنفسك',
			benefitEn: note || 'A dua you saved for yourself',
			explanation: note || 'أضفته بنفسك من محفوظاتك.',
			explanationEn: note || 'Added by you from your own collection.',
			source: 'محفوظ شخصي',
			custom: true,
		};
		setCustom(prev => [item, ...prev]);
		setDraftText('');
		setDraftCount('1');
		setDraftNote('');
		setComposerOpen(false);
		setOpenId('custom');
		setFinished(false);
		setDir(1);
		setPage(0);
	};

	// Reader keys: Space / Enter counts, arrows move in reading direction, Escape closes.
	useEffect(() => {
		if (!openId) return undefined;
		const onKey = event => {
			if (composerOpen || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
			if (event.key === 'Escape') {
				event.preventDefault();
				closeReader();
				return;
			}
			const target = event.target;
			if (target?.closest?.('input, textarea, select, [contenteditable="true"], button, a')) return;
			if (event.key === ' ' || event.key === 'Enter') {
				event.preventDefault();
				bump();
			} else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
				event.preventDefault();
				const forward = (event.key === 'ArrowLeft') === ar;
				goTo(safePage + (forward ? 1 : -1));
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [openId, composerOpen, bump, goTo, safePage, ar, closeReader]);

	// The page behind the reader stays put.
	useEffect(() => {
		if (!openId) return undefined;
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prev;
		};
	}, [openId]);

	const need = current ? Number(current.count) || 1 : 1;
	const taps = current ? Math.min(Number(progress[current.id]) || 0, need) : 0;
	const done = current ? taps >= need : false;
	const saved = current ? current.custom || favorites.has(current.id) : false;
	const openStats = openId ? sectionStats[openId] : { total: 0, done: 0 };
	const isComplete = id => sectionStats[id].total > 0 && sectionStats[id].done === sectionStats[id].total;
	// What to read next: the section for this time of day, or the next unfinished one after it.
	const nextUp = isComplete(suggested)
		? DAY_ORDER.slice(DAY_ORDER.indexOf(suggested) + 1).find(id => !isComplete(id)) || null
		: suggested;
	const sky = picked || nextUp || suggested;
	const skyStats = sectionStats[sky];
	const skyLeft = skyStats.total - skyStats.done;
	const listId = showSaved ? 'custom' : sky;
	const list = itemsFor(listId);
	const dayTotal = DAY_ORDER.reduce((sum, id) => sum + sectionStats[id].total, 0);
	const greeting =
		suggested === 'morning'
			? ar ? 'صباح الخير' : 'Good morning'
			: suggested === 'evening'
				? ar ? 'مساء الخير' : 'Good evening'
				: ar ? 'ليلة هادئة' : 'Good night';
	const PrevIcon = ar ? ChevronRight : ChevronLeft;
	const NextIcon = ar ? ChevronLeft : ChevronRight;
	const along = hour => `${ar ? 100 - skyX(hour) : skyX(hour)}%`;
	const sunUp = skyY(hour) < HORIZON;

	const pickSection = id => {
		setPicked(id);
		setShowSaved(false);
	};

	const reader = openId ? (
		<div
			className={`adk-reader adk-tone--${openId === 'custom' ? sky : openId}`}
			dir={ar ? 'rtl' : 'ltr'}
			role="dialog"
			aria-modal="true"
			aria-label={sectionName(openId)}
		>
			<div className="adk-reader__bar">
				<div className="adk-reader__row">
					<button type="button" className="adk-icon-btn" onClick={closeReader} aria-label={ar ? 'رجوع إلى أذكاري' : 'Back to My Adhkar'} autoFocus>
						<X size={22} aria-hidden />
					</button>
					<div className="adk-reader__title">
						<span className="adk-reader__name">{sectionName(openId)}</span>
						{items.length > 0 ? (
							<span className="adk-reader__count" aria-live="polite">
								{current && !finished
									? ar
										? `${fmt(safePage + 1)} من ${fmt(items.length)}`
										: `${safePage + 1} of ${items.length}`
									: ar
										? `${fmt(openStats.done)} من ${fmt(openStats.total)}`
										: `${openStats.done} of ${openStats.total}`}
							</span>
						) : null}
					</div>
					{current && !finished && !current.custom ? (
						<button
							type="button"
							className={`adk-icon-btn ${saved ? 'is-on' : ''}`}
							onClick={() => toggleSaved(current.id)}
							aria-pressed={saved}
							aria-label={ar ? 'احفظ هذا الذكر' : 'Save this dhikr'}
							title={saved ? (ar ? 'محفوظ' : 'Saved') : ar ? 'احفظ' : 'Save'}
						>
							<Bookmark size={21} fill={saved ? 'currentColor' : 'none'} aria-hidden />
						</button>
					) : null}
					{current && !finished && current.custom ? (
						<button
							type="button"
							onClick={() => (armedDelete ? removeCustom(current.id) : setArmedDelete(true))}
							onBlur={() => setArmedDelete(false)}
							aria-label={armedDelete ? (ar ? 'اضغط مرة أخرى للحذف' : 'Tap again to delete') : ar ? 'حذف الدعاء' : 'Delete dua'}
							className={`adk-icon-btn adk-icon-btn--danger ${armedDelete ? 'is-armed' : ''}`}
						>
							<Trash2 size={20} aria-hidden />
							{armedDelete ? <span>{ar ? 'احذف؟' : 'Delete?'}</span> : null}
						</button>
					) : null}
				</div>
				<div className="adk-reader__progress" aria-hidden>
					{items.map((item, i) => (
						<span key={item.id} className={`${isDone(item, progress) ? 'is-done' : ''} ${i === safePage && !finished ? 'is-here' : ''}`} />
					))}
				</div>
			</div>

			<div
				className="adk-reader__scroll"
				onPointerDown={onReaderPointerDown}
				onPointerUp={onReaderPointerUp}
				onPointerCancel={onReaderPointerCancel}
			>
				{!current ? (
					<div className="adk-done">
						<h2 className="adk-done__title">{ar ? 'لا شيء محفوظ بعد' : 'Nothing saved yet'}</h2>
						<div className="adk-done__actions">
							<button type="button" className="adk-btn" onClick={closeReader}>
								{ar ? 'رجوع' : 'Back'}
							</button>
						</div>
					</div>
				) : finished ? (
					<div className="adk-done">
						<span className="adk-done__mark">
							<Check size={34} strokeWidth={2.6} aria-hidden />
						</span>
						<h2 className="adk-done__title adk-serif">{ar ? `أتممت ${sectionName(openId)}` : `${sectionName(openId)} complete`}</h2>
						<p className="adk-done__sub">{ar ? 'تقبّل الله منك، وجعلها في ميزان حسناتك.' : 'May Allah accept it from you.'}</p>
						<div className="adk-done__actions">
							<button type="button" className="adk-btn" onClick={closeReader}>
								{ar ? 'رجوع إلى أذكاري' : 'Back to My Adhkar'}
							</button>
							<button type="button" className="adk-btn adk-btn--quiet" onClick={() => goTo(0)}>
								<BookOpen size={18} aria-hidden />
								{ar ? 'راجع الأذكار' : 'Review'}
							</button>
							<button type="button" className="adk-btn adk-btn--quiet" onClick={resetSection}>
								<RotateCcw size={18} aria-hidden />
								{ar ? 'ابدأ من جديد' : 'Start over'}
							</button>
						</div>
					</div>
				) : (
					<article key={current.id} className={`adk-page ${dir > 0 ? 'adk-in-next' : 'adk-in-prev'}`}>
						{/* Tapping the text counts too; the button below is the labelled control. */}
						<div className={`adk-tap ${done ? 'is-done' : ''}`} onClick={bump} lang="ar" dir="rtl">
							{(current.parts?.length ? current.parts : [current.text]).map((part, i) => (
								<p key={i} className={`adk-text adk-serif ${part.length > 260 || current.parts?.length ? 'is-long' : ''}`}>
									{part}
								</p>
							))}
						</div>

						{/* Benefit, explanation, and source stay open, always Arabic as in the source. */}
						<div className="adk-note" dir="rtl" lang="ar">
							<p className="adk-note__lead adk-naskh">{current.benefit}</p>
							{current.explanation && current.explanation !== current.benefit ? <p className="adk-naskh">{current.explanation}</p> : null}
							{current.source ? <p className="adk-note__source adk-naskh">المصدر: {current.source}</p> : null}
						</div>
					</article>
				)}
			</div>

			{current && !finished ? (
				<div className="adk-dock">
					<div className="adk-dock__row">
						<button type="button" className="adk-dock__move" disabled={safePage <= 0} onClick={() => goTo(safePage - 1)} aria-label={ar ? 'الذكر السابق' : 'Previous dhikr'}>
							<PrevIcon size={24} aria-hidden />
						</button>
						<button
							type="button"
							className={`adk-count ${done ? 'is-done' : ''}`}
							onClick={bump}
							aria-disabled={done || undefined}
							aria-label={
								done
									? ar ? 'اكتمل هذا الذكر' : 'This dhikr is complete'
									: ar ? `عُدّ مرة، ${fmt(taps)} من ${fmt(need)}` : `Count once, ${taps} of ${need}`
							}
						>
							<svg viewBox="0 0 100 100" aria-hidden>
								<circle cx="50" cy="50" r="46" />
								<circle className="is-fill" cx="50" cy="50" r="46" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - (taps / need) * 100} />
							</svg>
							{done ? (
								<Check size={34} strokeWidth={2.6} aria-hidden />
							) : (
								<span className="adk-count__num" key={taps}>
									{fmt(need - taps)}
								</span>
							)}
						</button>
						<button type="button" className="adk-dock__move" disabled={safePage >= items.length - 1} onClick={() => goTo(safePage + 1)} aria-label={ar ? 'الذكر التالي' : 'Next dhikr'}>
							<NextIcon size={24} aria-hidden />
						</button>
					</div>
					<div className="adk-dock__foot">
						{done ? (
							<button type="button" className="adk-link" onClick={resetItem}>
								<RotateCcw size={14} aria-hidden />
								{ar ? 'أعد العدّ' : 'Count again'}
							</button>
						) : need > 3 ? (
							<button type="button" className="adk-link" onClick={() => record(need)}>
								<CheckCheck size={15} aria-hidden />
								{ar ? `قرأتها ${repeatLabel(need, ar, fmt)}` : `I said it ${repeatLabel(need, ar, fmt)}`}
							</button>
						) : (
							<span>{taps ? (ar ? 'اضغط مع كل مرة' : 'Tap each time you say it') : ar ? `تُقال ${repeatLabel(need, ar, fmt)}` : `Say it ${repeatLabel(need, ar, fmt).toLowerCase()}`}</span>
						)}
					</div>
				</div>
			) : null}
		</div>
	) : null;

	return (
		<div className={`adk wa-dk adk-tone--${sky}`} dir={ar ? 'rtl' : 'ltr'}>
			<section className="adk-sky" aria-label={ar ? 'يومك' : 'Your day'}>
				{DAY_ORDER.map(id => (
					<span key={id} className={`adk-sky__air is-${id} ${id === sky ? 'is-on' : ''}`} aria-hidden />
				))}
				<div className="adk-sky__in">
					<div className="adk-sky__top">
						{onExit ? (
							<button type="button" className="adk-sky__btn adk-sky__back" onClick={onExit} aria-label={ar ? 'رجوع إلى المحادثات' : 'Back to chats'}>
								<ArrowRight size={21} className={ar ? '' : 'rotate-180'} aria-hidden />
							</button>
						) : null}
						<span className="adk-sky__date">{hijri}</span>
						<button type="button" className={`adk-sky__btn ${showSaved ? 'is-on' : ''}`} onClick={() => setShowSaved(v => !v)} aria-pressed={showSaved}>
							<Bookmark size={17} fill={showSaved ? 'currentColor' : 'none'} aria-hidden />
							{ar ? 'المحفوظ' : 'Saved'}
							{savedItems.length ? <b>{fmt(savedItems.length)}</b> : null}
						</button>
					</div>

					<div className="adk-sky__say">
						<div>
							<h1 className={`adk-hello ${ar ? 'adk-serif' : ''}`}>{greeting}</h1>
							<p>
								{!nextUp && !picked
									? ar ? 'أتممت أذكار اليوم، تقبّل الله منك.' : "You completed today's adhkar. May Allah accept it."
									: !skyLeft
										? ar ? `أتممت ${sectionName(sky)}، تقبّل الله منك.` : `${sectionName(sky)} complete. May Allah accept it.`
										: skyStats.done
											? ar ? `بقي لك ${adhkarWord(skyLeft, ar, fmt)} من ${sectionName(sky)}` : `${adhkarWord(skyLeft, ar, fmt)} left in ${sectionName(sky)}`
											: ar ? `${sectionName(sky)}، ${adhkarWord(skyStats.total, ar, fmt)}` : `${sectionName(sky)}, ${adhkarWord(skyStats.total, ar, fmt)}`}
							</p>
						</div>
						<button type="button" className="adk-start" onClick={() => openSection(sky)}>
							{!skyLeft
								? ar ? 'اقرأها مرة أخرى' : 'Read again'
								: skyStats.done
									? ar ? 'أكمل القراءة' : 'Continue'
									: ar ? 'ابدأ القراءة' : 'Start reading'}
						</button>
					</div>

				</div>
				<div className="adk-path">
					<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
						<rect x="0" y={HORIZON} width="100" height={100 - HORIZON} />
						<path d={SUN_PATH} />
					</svg>
					<span className={`adk-path__sun ${sunUp ? '' : 'is-moon'}`} style={{ left: along(hour), top: `${skyY(hour)}%` }} aria-hidden />
					{DAY_ORDER.map(id => {
						const st = sectionStats[id];
						const complete = isComplete(id);
						const Icon = complete ? Check : SECTION_ICONS[id];
						const section = ADHKAR_SECTIONS.find(x => x.id === id);
						return (
							<button
								key={id}
								type="button"
								className={`adk-stop ${id === sky ? 'is-on' : ''}`}
								style={{ left: along(STATION_HOUR[id]), top: `${skyY(STATION_HOUR[id])}%` }}
								onClick={() => pickSection(id)}
								aria-pressed={id === sky}
								aria-label={ar ? `${sectionName(id)}، ${fmt(st.done)} من ${fmt(st.total)}` : `${sectionName(id)}, ${st.done} of ${st.total}`}
							>
								<Icon size={16} strokeWidth={complete ? 3 : 2} aria-hidden />
								{ar ? section?.labelAr : section?.labelEn}
								{st.done && !complete ? <small dir="ltr">{`${fmt(st.done)}/${fmt(st.total)}`}</small> : null}
							</button>
						);
					})}
				</div>
			</section>

			<div className="adk-body">
				<section className="adk-week" aria-label={ar ? 'آخر 7 أيام' : 'Last 7 days'}>
					<h2 className="adk-week__title">
						<Flame size={18} className={streak ? 'is-lit' : ''} aria-hidden />
						{streak
							? ar
								? streak === 1 ? 'يوم واحد متواصل' : streak === 2 ? 'يومان متواصلان' : `${fmt(streak)} ${streak <= 10 ? 'أيام متواصلة' : 'يومًا متواصلًا'}`
								: `${streak} ${streak === 1 ? 'day' : 'days'} in a row`
							: ar ? 'ابدأ أيامك المتواصلة اليوم' : 'Start your streak today'}
					</h2>
					<ol className="adk-week__days">
						{week.map(d => {
							const name = dayFmt.format(new Date(`${d.day}T12:00:00Z`));
							const text = `${name}: ${adhkarWord(d.done, ar, fmt)}`;
							return (
								<li key={d.day} className={`${d.today ? 'is-today' : ''} ${d.full ? 'is-full' : ''}`} title={d.done ? text : name}>
									<span className="adk-week__dot" style={{ '--part': `${Math.min(100, (d.done / dayTotal) * 100)}%` }} aria-hidden>
										<i>{d.full ? <Check size={15} strokeWidth={3} /> : d.done ? fmt(d.done) : ''}</i>
									</span>
									<span className="adk-week__name">{d.today ? (ar ? 'اليوم' : 'Today') : name}</span>
									<span className="sr-only">{d.done ? text : ar ? 'لا شيء' : 'none'}</span>
								</li>
							);
						})}
					</ol>
					<p className="adk-week__hint">
						{ar ? 'يُحسب اليوم إذا أتممت أذكار الصباح أو المساء كاملة.' : 'A day counts when you finish all the morning or evening adhkar.'}
					</p>
				</section>

				<section className="adk-list" aria-label={sectionName(listId)}>
					<div className="adk-list__head">
						<h2>{sectionName(listId)}</h2>
						{showSaved ? (
							<button type="button" className="adk-link" onClick={() => setComposerOpen(true)}>
								<Plus size={17} aria-hidden />
								{ar ? 'أضف دعاءً' : 'Add a dua'}
							</button>
						) : null}
					</div>
					{list.length ? (
						<ol key={listId} className="adk-list__rows">
							{list.map((item, i) => {
								const count = Number(item.count) || 1;
								const complete = isDone(item, progress);
								return (
									<li key={item.id}>
										<button type="button" className={`adk-row ${complete ? 'is-done' : ''}`} onClick={() => openSection(listId, i)}>
											<span className="adk-row__mark" aria-hidden>
												{complete ? <Check size={14} strokeWidth={3} /> : null}
											</span>
											<span className="adk-row__text adk-serif" lang="ar" dir="rtl">
												{item.text}
											</span>
											<span className="adk-row__times">{complete ? (ar ? 'تمّ' : 'Done') : repeatLabel(count, ar, fmt)}</span>
										</button>
									</li>
								);
							})}
						</ol>
					) : (
						<div className="adk-empty">
							<p>
								{ar
									? 'أثناء القراءة اضغط علامة الحفظ على أي ذكر تحبه ليظهر هنا، أو أضف دعاءً تكتبه بنفسك. كل ذلك يبقى على جهازك.'
									: 'While reading, tap the bookmark on any dhikr you love to keep it here, or add a dua of your own. It all stays on this device.'}
							</p>
							<button type="button" className="adk-btn" onClick={() => setComposerOpen(true)}>
								<Plus size={18} aria-hidden />
								{ar ? 'أضف دعاءً' : 'Add a dua'}
							</button>
						</div>
					)}
				</section>
			</div>

			{mounted && reader ? createPortal(reader, document.body) : null}

			{composerOpen && mounted
				? createPortal(
						<div className="adk-sheet" role="presentation" onClick={() => setComposerOpen(false)} dir={ar ? 'rtl' : 'ltr'}>
							<div
								role="dialog"
								aria-modal="true"
								aria-label={ar ? 'دعاء جديد' : 'New dua'}
								onClick={event => event.stopPropagation()}
								onKeyDown={event => event.key === 'Escape' && setComposerOpen(false)}
								className="adk-sheet__panel"
							>
								<div className="adk-sheet__head">
									<h2>
										{ar ? 'دعاء جديد' : 'New dua'}
									</h2>
									<button type="button" onClick={() => setComposerOpen(false)} className="adk-icon-btn" aria-label={ar ? 'إغلاق' : 'Close'}>
										<X size={20} aria-hidden />
									</button>
								</div>
								<form className="adk-sheet__form" onSubmit={addCustom}>
									<label className="adk-field">
										<span>{ar ? 'نص الدعاء' : 'Dua text'}</span>
										<textarea
											value={draftText}
											onChange={event => setDraftText(event.target.value)}
											rows={4}
											required
											autoFocus
											dir="auto"
											placeholder={ar ? 'اكتب الدعاء هنا…' : 'Write the dua here…'}
											className="adk-input"
										/>
									</label>
									<div className="adk-sheet__pair">
										<label className="adk-field">
											<span>{ar ? 'مرات التكرار' : 'Repetitions'}</span>
											<input
												inputMode="numeric"
												value={draftCount}
												onChange={event => setDraftCount(event.target.value.replace(/[^\d]/g, ''))}
												className="adk-input"
											/>
										</label>
										<label className="adk-field">
											<span>{ar ? 'فائدته (اختياري)' : 'Its benefit (optional)'}</span>
											<input value={draftNote} onChange={event => setDraftNote(event.target.value)} maxLength={160} className="adk-input" />
										</label>
									</div>
									<button type="submit" disabled={!draftText.trim()} className="adk-btn">
										<Check size={18} aria-hidden />
										{ar ? 'حفظ الدعاء' : 'Save dua'}
									</button>
								</form>
							</div>
						</div>,
						document.body,
					)
				: null}
		</div>
	);
}
