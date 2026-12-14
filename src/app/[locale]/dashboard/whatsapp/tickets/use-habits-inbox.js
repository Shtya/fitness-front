'use client';

import { useEffect, useSyncExternalStore } from 'react';
import api from '@/utils/axios';
import { playReminder } from './habits-sound';

/*
 * The Habits chat's messages (morning digest + reminder alerts), written by the server each
 * minute. One store for the page: the pinned row and the open chat read the same copy.
 * Polled every minute and when the tab comes back; a push notification also wakes it.
 */

const POLL_MS = 60_000;
const EMPTY = { feed: [], readAt: 0, unread: 0, loaded: false };
let snapshot = EMPTY;
const listeners = new Set();
let users = 0;
let timer = 0;
let inFlight = null;
/** Whose messages the store holds: a different signed-in account ("view as") starts empty. */
let owner = '';
const signedInId = () => {
	try {
		return String(JSON.parse(window.localStorage.getItem('user') || 'null')?.id || '');
	} catch {
		return '';
	}
};

/**
 * A new reminder that shows up while the page is in front gets a soft bell here: the system
 * notification is muted when the app is focused (see worker/index.js), so without this an
 * open app would get the reminder silently. Only items from the last few minutes count, never
 * the ones already there at the first load.
 */
const FRESH_MS = 5 * 60_000;
function chimeForNew(prev, next) {
	if (!prev.loaded || typeof document === 'undefined' || document.visibilityState !== 'visible') return;
	const seen = new Set(prev.feed.map(x => x.id));
	const now = Date.now();
	if (next.feed.some(x => !seen.has(x.id) && x.kind !== 'digest' && now - Number(x.at) < FRESH_MS)) playReminder();
}

const emit = next => {
	chimeForNew(snapshot, next);
	snapshot = next;
	listeners.forEach(fn => fn());
};

const take = data => ({
	feed: Array.isArray(data?.feed) ? data.feed : [],
	readAt: Number(data?.readAt) || 0,
	unread: Number(data?.unread) || 0,
	loaded: true,
});

export function refreshHabitsInbox() {
	if (inFlight) return inFlight;
	inFlight = api
		.get('/habits/inbox')
		.then(({ data }) => {
			if (signedInId() === owner) emit(take(data));
		})
		.catch(() => {})
		.finally(() => {
			inFlight = null;
		});
	return inFlight;
}

/** Everything up to now is read (opening the chat). */
export function markHabitsInboxRead() {
	const at = Date.now();
	if (!snapshot.unread && snapshot.readAt >= (snapshot.feed.at(-1)?.at || 0)) return;
	emit({ ...snapshot, readAt: at, unread: 0 });
	api.post('/habits/read', { at }).catch(() => {});
}

const onVisible = () => document.visibilityState === 'visible' && void refreshHabitsInbox();
const onPush = event => {
	if (event.data?.kind === 'habit' || event.data?.data?.kind === 'habit') void refreshHabitsInbox();
};

function start() {
	users += 1;
	if (users > 1) return;
	const id = signedInId();
	if (id !== owner) {
		owner = id;
		inFlight = null;
		emit(EMPTY);
	}
	void refreshHabitsInbox();
	timer = window.setInterval(() => void refreshHabitsInbox(), POLL_MS);
	document.addEventListener('visibilitychange', onVisible);
	navigator.serviceWorker?.addEventListener?.('message', onPush);
}

function stop() {
	users -= 1;
	if (users > 0) return;
	window.clearInterval(timer);
	document.removeEventListener('visibilitychange', onVisible);
	navigator.serviceWorker?.removeEventListener?.('message', onPush);
}

const subscribe = fn => {
	listeners.add(fn);
	return () => listeners.delete(fn);
};

/** { feed, readAt, unread, loaded }; `enabled` false skips the polling (e.g. showcase mode). */
export function useHabitsInbox(enabled = true) {
	const state = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
	useEffect(() => {
		if (!enabled) return undefined;
		start();
		return stop;
	}, [enabled]);
	return state;
}
