/**
 * Pages you have heard in full from the reciter: every ayah on the page played to its end.
 *   { [page]: { at: time the last ayah finished (0 while still missing some), heard: ['s:a', …] } }
 * Once a page is complete only its time is kept. Kept in localStorage on this device.
 */

export const LS_PAGES_HEARD = 'so7ba:quran:pages-heard:v1';
export const PAGES_HEARD_EVENT = 'so7ba:quran-pages-heard';

/** When the page was heard in full, or 0. */
export const heardAt = (log, page) => Number(log?.[page]?.at) || 0;

/**
 * One ayah finished playing. `pageKeys` = the ayat on that page ('s:a').
 * → { log, done } — done is true only when this ayah completed the page.
 */
export function recordAyahHeard(log, page, pageKeys, key, now = Date.now()) {
	const keys = Array.isArray(pageKeys) ? pageKeys : [];
	if (!keys.includes(key)) return { log, done: false };
	const entry = log?.[page];
	if (entry?.at) return { log, done: false };
	const heard = new Set(Array.isArray(entry?.heard) ? entry.heard : []);
	if (heard.has(key)) return { log, done: false };
	heard.add(key);
	const complete = keys.every(k => heard.has(k));
	const next = { ...(log || {}), [page]: complete ? { at: now } : { at: 0, heard: [...heard] } };
	return { log: next, done: complete };
}

export function readPagesHeard() {
	try {
		const v = JSON.parse(localStorage.getItem(LS_PAGES_HEARD) || '{}');
		return v && typeof v === 'object' ? v : {};
	} catch {
		return {};
	}
}

/** Save one finished ayah; tells the open reader when a page becomes complete. → true if it did. */
export function markAyahHeard(page, pageKeys, key, now = Date.now()) {
	const { log, done } = recordAyahHeard(readPagesHeard(), page, pageKeys, key, now);
	try {
		localStorage.setItem(LS_PAGES_HEARD, JSON.stringify(log));
		if (done) window.dispatchEvent(new Event(PAGES_HEARD_EVENT));
	} catch {
		/* storage blocked: nothing kept */
	}
	return done;
}
