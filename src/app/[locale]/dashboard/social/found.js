// The pages and words he brought posts from, each with what was found there, kept in this browser so that he can come back to them.

const MOST_PAGES = 30;
const MOST_POSTS = 400;
const OLD_LIST = 'social:pages'; // before the posts themselves were kept: only the addresses

const open = () => new Promise((resolve, reject) => {
	const ask = indexedDB.open('social', 1);
	ask.onupgradeneeded = () => ask.result.createObjectStore('found', { keyPath: 'key' });
	ask.onsuccess = () => resolve(ask.result);
	ask.onerror = () => reject(ask.error);
});
async function run(mode, work) {
	const db = await open();
	try {
		return await new Promise((resolve, reject) => {
			const tx = db.transaction('found', mode);
			const ask = work(tx.objectStore('found'));
			tx.oncomplete = () => resolve(ask?.result);
			tx.onerror = tx.onabort = () => reject(tx.error);
		});
	} finally { db.close(); }
}

export const keyOf = page => page.trim().replace(/^https?:\/\//i, '').replace(/^(www|m|web)\./i, '').replace(/\/+$/, '');
const isLink = key => /^[^\s/]+\.[^\s/]+\/\S/.test(key);

/** The name most of its posts carry; a search keeps its own word. */
function nameOf(key, posts) {
	if (!isLink(key)) return '';
	const names = new Map();
	for (const { by } of posts) if (by) names.set(by, (names.get(by) || 0) + 1);
	return [...names].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

/** Newest first. A browser that keeps nothing (a private window) gives an empty list. */
export async function foundPages() {
	try {
		const list = await run('readonly', s => s.getAll());
		const old = (() => { try { return JSON.parse(localStorage.getItem(OLD_LIST)) || []; } catch { return []; } })();
		for (const page of old) if (!list.some(p => p.key === keyOf(page))) list.push({ key: keyOf(page), page, name: '', at: 0, posts: [], used: [] });
		return list.sort((a, b) => b.at - a.at);
	} catch { return []; }
}

/** New posts come first and take the place of their older copy; the rest of what was found before stays. */
export async function keepFound(page, posts) {
	const key = keyOf(page);
	try {
		const old = await run('readonly', s => s.get(key));
		const all = [...posts, ...(old?.posts || []).filter(p => !posts.some(n => n.id === p.id))].slice(0, MOST_POSTS);
		await run('readwrite', s => s.put({ key, page, name: nameOf(key, all), at: Date.now(), posts: all, used: old?.used || [] }));
		for (const extra of (await foundPages()).slice(MOST_PAGES)) await forgetFound(extra.key);
	} catch { /* nothing is kept, and the posts are still on the screen */ }
	return foundPages();
}

/** These went into his own posts, so the list can say so next time. */
export async function markUsed(ids) {
	try {
		for (const page of await run('readonly', s => s.getAll())) {
			const mine = ids.filter(id => page.posts.some(p => p.id === id) && !page.used.includes(id));
			if (mine.length) await run('readwrite', s => s.put({ ...page, used: [...page.used, ...mine] }));
		}
	} catch { /* only a mark */ }
}

export async function forgetFound(key) {
	try {
		const old = JSON.parse(localStorage.getItem(OLD_LIST)) || [];
		localStorage.setItem(OLD_LIST, JSON.stringify(old.filter(p => keyOf(p) !== key)));
	} catch { /* there was no old list */ }
	await run('readwrite', s => s.delete(key)).catch(() => {});
}
