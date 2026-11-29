'use client';

/*
 * The sticker library, kept for the whole session so the panel opens instantly.
 *
 * - The first open loads the list and the previews; later opens show them straight away.
 * - The list is re-read quietly when it is a few minutes old (only new stickers download).
 * - Importing stickers from chat history (the slow "sync") runs on its own, in the
 *   background, at most every few hours, never on each open.
 * - Favourites are kept per account in this browser and come first.
 */

import api from '@/utils/axios';

const LIST_FRESH_MS = 5 * 60_000;
const HISTORY_SYNC_EVERY_MS = 6 * 60 * 60_000;
const SYNC_KEY = 'wa-sticker-sync-at:';
const FAV_KEY = 'wa-sticker-favorites:';
const PREVIEW_BATCH = 24;

const byAccount = new Map();
const listeners = new Set();

function entry(accountId) {
	let e = byAccount.get(accountId);
	if (!e) {
		e = { items: null, loadedAt: 0, previews: {}, loading: null, syncing: null, pendingPreviews: new Set() };
		byAccount.set(accountId, e);
	}
	return e;
}

function emit(accountId) {
	for (const fn of listeners) {
		try {
			fn(accountId);
		} catch {
			/* listener errors stay local */
		}
	}
}

export function subscribeStickers(fn) {
	listeners.add(fn);
	return () => listeners.delete(fn);
}

export function stickerSnapshot(accountId) {
	const e = byAccount.get(accountId);
	return {
		items: e?.items || null,
		previews: e?.previews || {},
		loading: Boolean(e?.loading),
		syncing: Boolean(e?.syncing),
	};
}

async function fetchPreview(accountId, item) {
	const { data, headers } = await api.get(`/whatsapp/accounts/${accountId}/stickers/${item.id}/content`, {
		responseType: 'blob',
	});
	const type = String(headers['content-type'] || data.type || 'image/webp').split(';')[0];
	return URL.createObjectURL(new Blob([data], { type }));
}

/** Download the previews we do not have yet, a batch at a time. */
async function fillPreviews(accountId) {
	const e = entry(accountId);
	const todo = (e.items || []).filter(item => !e.previews[item.id] && !e.pendingPreviews.has(item.id));
	for (let i = 0; i < todo.length; i += PREVIEW_BATCH) {
		const batch = todo.slice(i, i + PREVIEW_BATCH);
		batch.forEach(item => e.pendingPreviews.add(item.id));
		const urls = await Promise.all(
			batch.map(item =>
				fetchPreview(accountId, item).catch(() => null),
			),
		);
		batch.forEach((item, k) => {
			e.pendingPreviews.delete(item.id);
			if (urls[k]) e.previews = { ...e.previews, [item.id]: urls[k] };
		});
		emit(accountId);
	}
}

function setItems(accountId, items) {
	const e = entry(accountId);
	e.items = items;
	e.loadedAt = Date.now();
	// let go of previews for stickers that left the library
	const keep = new Set(items.map(item => item.id));
	for (const [id, url] of Object.entries(e.previews)) {
		if (!keep.has(id)) {
			URL.revokeObjectURL(url);
			delete e.previews[id];
		}
	}
	emit(accountId);
	void fillPreviews(accountId);
}

/** Show what we have; read the list again only when it is missing or a few minutes old. */
export function loadStickers(accountId, { force = false } = {}) {
	if (!accountId) return Promise.resolve(null);
	const e = entry(accountId);
	if (e.loading) return e.loading;
	if (!force && e.items && Date.now() - e.loadedAt < LIST_FRESH_MS) {
		void fillPreviews(accountId);
		return Promise.resolve(e.items);
	}
	e.loading = api
		.get(`/whatsapp/accounts/${accountId}/stickers`)
		.then(({ data }) => {
			setItems(accountId, data?.items || []);
			return e.items;
		})
		.finally(() => {
			e.loading = null;
			emit(accountId);
		});
	emit(accountId);
	return e.loading;
}

function lastHistorySync(accountId) {
	try {
		return Number(window.localStorage.getItem(SYNC_KEY + accountId)) || 0;
	} catch {
		return 0;
	}
}

/**
 * Import stickers from chat history. `background` runs it only when the last one was hours
 * ago (new stickers people sent you arrive this way); a manual sync always runs.
 */
export function syncStickersFromHistory(accountId, { background = false } = {}) {
	if (!accountId) return Promise.resolve(null);
	const e = entry(accountId);
	if (e.syncing) return e.syncing;
	if (background && Date.now() - lastHistorySync(accountId) < HISTORY_SYNC_EVERY_MS) return Promise.resolve(null);
	try {
		window.localStorage.setItem(SYNC_KEY + accountId, String(Date.now()));
	} catch {
		/* storage off: it just runs again next session */
	}
	e.syncing = api
		.post(`/whatsapp/accounts/${accountId}/stickers/sync`, null, { timeout: 120000 })
		.then(({ data }) => {
			if (Array.isArray(data?.items)) setItems(accountId, data.items);
			return data;
		})
		.finally(() => {
			e.syncing = null;
			emit(accountId);
		});
	emit(accountId);
	return e.syncing;
}

/** Put a sticker the library just gained (upload, "Add to my stickers") at the front. */
export function rememberSticker(accountId, item) {
	if (!accountId || !item?.id) return;
	const e = entry(accountId);
	const items = e.items || [];
	setItems(accountId, [item, ...items.filter(x => x.id !== item.id)]);
}

export function forgetSticker(accountId, stickerId) {
	const e = entry(accountId);
	if (!e.items) return;
	setItems(accountId, e.items.filter(x => x.id !== stickerId));
}

/* ─── favourites (this browser) ─── */
export function readFavorites(accountId) {
	try {
		const list = JSON.parse(window.localStorage.getItem(FAV_KEY + accountId) || '[]');
		return Array.isArray(list) ? list.map(String) : [];
	} catch {
		return [];
	}
}

export function toggleFavorite(accountId, stickerId) {
	const current = readFavorites(accountId);
	const next = current.includes(stickerId) ? current.filter(id => id !== stickerId) : [stickerId, ...current];
	try {
		window.localStorage.setItem(FAV_KEY + accountId, JSON.stringify(next.slice(0, 500)));
	} catch {
		/* storage off */
	}
	emit(accountId);
	return next;
}

/** Save the sticker from a message into the library, then favourite it. */
export async function addStickerFromAttachment(accountId, attachmentId) {
	const { data } = await api.post(`/whatsapp/accounts/${accountId}/stickers/from-attachment/${attachmentId}`);
	rememberSticker(accountId, data);
	if (data?.id && !readFavorites(accountId).includes(data.id)) toggleFavorite(accountId, data.id);
	return data;
}

/* ─── sounds: the voice notes and audio saved to the library ("Save to library"), sent in one tap ─── */
const sounds = { items: null, loadedAt: 0, loading: null };
const SOUND_KINDS = new Set(['voice', 'audio', 'ptt']);

export function soundSnapshot() {
	return { items: sounds.items, loading: Boolean(sounds.loading) };
}

export function loadSounds({ force = false } = {}) {
	if (sounds.loading) return sounds.loading;
	if (!force && sounds.items && Date.now() - sounds.loadedAt < LIST_FRESH_MS) return Promise.resolve(sounds.items);
	sounds.loading = api
		.get('/whatsapp/library/items')
		.then(({ data }) => {
			const list = Array.isArray(data?.items) ? data.items : [];
			sounds.items = list.filter(item => SOUND_KINDS.has(String(item?.mediaType || '').toLowerCase()));
			sounds.loadedAt = Date.now();
			return sounds.items;
		})
		.finally(() => {
			sounds.loading = null;
			emit('__sounds');
		});
	emit('__sounds');
	return sounds.loading;
}
