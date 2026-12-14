'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@/utils/axios';
import { DEFAULT_CARDS, dayKey, hid, mergeById, normalizeCard, normalizeHabit } from './habits-model';

const PUSH_MS = 600;
/** Every useHabits() on the page (Habits chat, tracker) shares edits through this event. */
const SYNC_EVENT = 'wa-habits:state';
let instanceSeq = 0;

/**
 * The local copy is per account: a browser can hold several (an admin "viewing as" a teammate
 * swaps the signed-in user in this same storage). An unkeyed copy would show one person's habits
 * in another's account and, on the first sync, write them into it. No signed-in id: no copy.
 */
function accountId() {
	try {
		const u = JSON.parse(window.localStorage.getItem('user') || 'null');
		return u?.id ? String(u.id) : '';
	} catch {
		return '';
	}
}

export function habitsCacheKey(kind = 'habits') {
	if (typeof window === 'undefined') return '';
	const id = accountId();
	return id ? `${kind === 'routines' ? 'wa-routines' : 'wa-habits'}:v2:${id}` : '';
}

/** The old copies (v1) were shared by every account on the browser: never read, removed. */
function dropSharedCopies() {
	try {
		['wa-habits:v1', 'wa-routines:v1', 'wa-habits:tz'].forEach(k => window.localStorage.removeItem(k));
	} catch {
		/* storage blocked */
	}
}

function readCache(key) {
	if (!key) return null;
	try {
		const v = JSON.parse(window.localStorage.getItem(key) || 'null');
		return v && typeof v === 'object' ? v : null;
	} catch {
		return null;
	}
}

/**
 * The habit tracker: works from a local copy at once (and offline), syncs with the account.
 * Each change sends only the habits / cards that changed; the server merges them by id.
 *
 * kind 'habits' (default): the tracker on the empty chat screen (with its motivation cards).
 * kind 'routines': the Habits chat's own list (medicines, every-few-days things) — separate
 * items, same shape; only these send reminders. Same API either way (`habits` = the items).
 */
export function useHabits(kind = 'habits') {
	const field = kind === 'routines' ? 'routines' : 'habits';
	const isTracker = field === 'habits';
	const [cacheKey] = useState(() => habitsCacheKey(field));
	const syncEvent = `${SYNC_EVENT}:${field}`;
	const today = dayKey();
	const [state, setState] = useState(() => {
		const c = typeof window === 'undefined' ? null : readCache(cacheKey);
		return {
			habits: (c?.habits || []).map(h => normalizeHabit(h, today)),
			cards: (c?.cards || []).map(normalizeCard),
			planStart: c?.planStart || '',
			loaded: Boolean(c),
		};
	});
	const [synced, setSynced] = useState(false);
	const selfId = useRef(0);
	if (!selfId.current) selfId.current = ++instanceSeq;
	const stateRef = useRef(state);
	stateRef.current = state;
	const pending = useRef({ habits: new Map(), cards: new Map(), planStart: '' });
	const timer = useRef(0);

	const persist = useCallback(next => {
		if (!cacheKey) return;
		try {
			window.localStorage.setItem(cacheKey, JSON.stringify({ habits: next.habits, cards: next.cards, planStart: next.planStart }));
		} catch {
			/* full / blocked: the account copy still has it */
		}
	}, [cacheKey]);

	const flush = useCallback(async () => {
		window.clearTimeout(timer.current);
		const p = pending.current;
		if (!p.habits.size && !p.cards.size && !p.planStart) return;
		const body = {};
		if (p.habits.size) body[field] = [...p.habits.values()];
		if (p.cards.size) body.cards = [...p.cards.values()];
		if (p.planStart) body.planStart = p.planStart;
		pending.current = { habits: new Map(), cards: new Map(), planStart: '' };
		try {
			await api.put('/habits', body);
		} catch {
			// keep them for the next try (newer edits of the same id win)
			(body[field] || []).forEach(h => !pending.current.habits.has(h.id) && pending.current.habits.set(h.id, h));
			(body.cards || []).forEach(c => !pending.current.cards.has(c.id) && pending.current.cards.set(c.id, c));
			if (body.planStart && !pending.current.planStart) pending.current.planStart = body.planStart;
		}
	}, [field]);
	const schedule = useCallback(() => {
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(() => void flush(), PUSH_MS);
	}, [flush]);

	const commit = useCallback(
		(next, changed = {}) => {
			stateRef.current = next;
			setState(next);
			persist(next);
			window.dispatchEvent(new CustomEvent(syncEvent, { detail: { from: selfId.current, state: next } }));
			(changed.habits || []).forEach(h => pending.current.habits.set(h.id, h));
			(changed.cards || []).forEach(c => pending.current.cards.set(c.id, c));
			if (changed.planStart && isTracker) pending.current.planStart = changed.planStart;
			if (changed.habits?.length || changed.cards?.length || changed.planStart) schedule();
		},
		[persist, schedule, syncEvent, isTracker],
	);

	// first load: merge the account copy with this device's (this account's own copy only)
	useEffect(() => {
		let live = true;
		dropSharedCopies();
		api
			.get('/habits')
			.then(({ data }) => {
				if (!live) return;
				const local = stateRef.current;
				const habits = mergeById(local.habits, data?.[field] || []).map(h => normalizeHabit(h, today));
				const isFirst = isTracker && !local.loaded && !(data?.cards || []).length && !local.cards.length;
				const cards = isFirst
					? DEFAULT_CARDS.map((c, i) => normalizeCard({ ...c, id: hid('c'), order: i, createdAt: Date.now(), updatedAt: Date.now() }))
					: isTracker
						? mergeById(local.cards, data?.cards || []).map(normalizeCard)
						: [];
				const planStart = data?.planStart || local.planStart || today;
				const serverAt = new Map([...(data?.[field] || []), ...(data?.cards || [])].map(x => [x.id, Number(x.updatedAt || 0)]));
				const newer = list => list.filter(x => x.updatedAt > (serverAt.get(x.id) ?? -1));
				commit(
					{ habits, cards, planStart, loaded: true },
					{ habits: newer(habits), cards: newer(cards), planStart: data?.planStart ? '' : planStart },
				);
				setSynced(true);
			})
			.catch(() => {
				if (!live) return;
				const s = stateRef.current;
				if (!s.planStart) commit({ ...s, planStart: today, loaded: true });
				setSynced(true);
			});
		const onHide = () => document.visibilityState === 'hidden' && void flush();
		document.addEventListener('visibilitychange', onHide);
		// Another useHabits() on the page changed something: show it here too (it sends it itself).
		const onSync = event => {
			if (event.detail?.from === selfId.current || !event.detail?.state) return;
			stateRef.current = event.detail.state;
			setState(event.detail.state);
		};
		window.addEventListener(syncEvent, onSync);
		// Reminders fire in this device's timezone and language.
		try {
			const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
			const lang = document.documentElement.lang?.startsWith('ar') ? 'ar' : 'en';
			const key = `${tz}|${lang}`;
			const tzKey = `wa-habits:tz:${accountId()}`;
			if (tz && window.localStorage.getItem(tzKey) !== key) {
				api.put('/habits', { tz, lang }).then(() => window.localStorage.setItem(tzKey, key)).catch(() => {});
			}
		} catch {
			/* no Intl / storage: the server uses Cairo */
		}
		return () => {
			live = false;
			window.removeEventListener(syncEvent, onSync);
			document.removeEventListener('visibilitychange', onHide);
			void flush();
		};
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	/* habits */
	const updateHabit = useCallback(
		(id, fn) => {
			const s = stateRef.current;
			const cur = s.habits.find(h => h.id === id);
			if (!cur) return;
			const next = normalizeHabit({ ...fn(cur), updatedAt: Date.now() }, today);
			commit({ ...s, habits: s.habits.map(h => (h.id === id ? next : h)) }, { habits: [next] });
		},
		[commit, today],
	);
	const addHabits = useCallback(
		list => {
			const s = stateRef.current;
			const top = s.habits.reduce((m, h) => Math.max(m, h.order), -1);
			const added = list.map((h, i) => normalizeHabit({ ...h, order: top + 1 + i, updatedAt: Date.now() }, today));
			commit({ ...s, habits: [...s.habits, ...added] }, { habits: added });
			return added;
		},
		[commit, today],
	);
	const removeHabit = useCallback(id => updateHabit(id, h => ({ ...h, deletedAt: Date.now() })), [updateHabit]);
	const reorder = useCallback(
		ids => {
			const s = stateRef.current;
			const now = Date.now();
			const changed = [];
			const habits = s.habits.map(h => {
				const i = ids.indexOf(h.id);
				if (i < 0 || h.order === i) return h;
				const n = { ...h, order: i, updatedAt: now };
				changed.push(n);
				return n;
			});
			commit({ ...s, habits }, { habits: changed });
		},
		[commit],
	);
	const setPlanStart = useCallback(day => commit({ ...stateRef.current, planStart: day }, { planStart: day }), [commit]);

	/* motivation cards */
	const saveCard = useCallback(
		card => {
			const s = stateRef.current;
			const exists = s.cards.some(c => c.id === card.id);
			const next = normalizeCard({ ...card, id: card.id || hid('c'), createdAt: card.createdAt || Date.now(), updatedAt: Date.now(), order: exists ? card.order : s.cards.length });
			commit({ ...s, cards: exists ? s.cards.map(c => (c.id === next.id ? next : c)) : [...s.cards, next] }, { cards: [next] });
		},
		[commit],
	);
	const removeCard = useCallback(
		id => {
			const s = stateRef.current;
			const card = s.cards.find(c => c.id === id);
			if (!card) return;
			const next = { ...card, deletedAt: Date.now(), updatedAt: Date.now() };
			commit({ ...s, cards: s.cards.map(c => (c.id === id ? next : c)) }, { cards: [next] });
		},
		[commit],
	);

	return {
		today,
		habits: state.habits,
		cards: state.cards.filter(c => !c.deletedAt).sort((a, b) => a.order - b.order),
		planStart: state.planStart || today,
		ready: state.loaded || synced,
		updateHabit,
		addHabits,
		removeHabit,
		reorder,
		setPlanStart,
		saveCard,
		removeCard,
	};
}
