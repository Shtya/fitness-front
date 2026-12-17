/*
 * Tajweed colours for one mushaf page: quran.com's rule markup for the page's verses, carried
 * over onto the page's own words (tajweed-align.js). Kept offline next to the pages.
 */

import { colourVerseWords, countRules } from './tajweed-align';
import { clampPage, storeGet, storePut } from './mushaf-pages';

const VERSION = 'tj1';
const memory = new Map(); // page → { [verseKey]: html }
const inflight = new Map();

async function loadMarkup(page) {
	if (memory.has(page)) return memory.get(page);
	if (inflight.has(page)) return inflight.get(page);
	const job = (async () => {
		const key = `${VERSION}:${page}`;
		const stored = await storeGet(key);
		if (stored && typeof stored === 'object' && Object.keys(stored).length) {
			memory.set(page, stored);
			return stored;
		}
		const res = await fetch(`https://api.quran.com/api/v4/verses/by_page/${page}?fields=text_uthmani_tajweed&per_page=300&mushaf=2`);
		if (!res.ok) throw new Error(`tajweed ${page}: ${res.status}`);
		const json = await res.json();
		const out = {};
		for (const v of json?.verses || []) if (v?.verse_key && v.text_uthmani_tajweed) out[v.verse_key] = v.text_uthmani_tajweed;
		if (!Object.keys(out).length) throw new Error(`tajweed ${page}: empty`);
		memory.set(page, out);
		void storePut(key, out);
		return out;
	})().finally(() => inflight.delete(page));
	inflight.set(page, job);
	return job;
}

/**
 * Colour a built page (mushaf-pages.js): { words: { 's:a:p': [{ t, r }] }, counts: { code: n } }.
 * A verse that cannot be lined up is simply left out (its words show uncoloured).
 */
export function colourPage(data, markup) {
	const byVerse = new Map();
	for (const line of data?.lines || []) {
		if (line.kind !== 'text') continue;
		for (const w of line.words) {
			if (w.end) continue;
			const k = `${w.s}:${w.a}`;
			if (!byVerse.has(k)) byVerse.set(k, []);
			byVerse.get(k).push(w);
		}
	}
	const words = {};
	const all = [];
	byVerse.forEach((list, k) => {
		const html = markup?.[k];
		if (!html) return;
		const sorted = [...list].sort((a, b) => a.p - b.p);
		const runs = colourVerseWords(html, sorted.map(w => w.t));
		if (!runs) return;
		sorted.forEach((w, i) => {
			if (runs[i]?.some(r => r.r)) {
				words[`${k}:${w.p}`] = runs[i];
				all.push(runs[i]);
			}
		});
	});
	return { words, counts: countRules(all) };
}

const coloured = new Map(); // page → result (for the page data it was built from)

export function cachedTajweed(page, data) {
	const hit = coloured.get(page);
	return hit && hit.data === data ? hit.value : null;
}

export async function loadTajweed(pageIn, data) {
	const page = clampPage(pageIn);
	const hit = cachedTajweed(page, data);
	if (hit) return hit;
	const markup = await loadMarkup(page);
	const value = colourPage(data, markup);
	coloured.set(page, { data, value });
	if (coloured.size > 12) coloured.delete(coloured.keys().next().value);
	return value;
}
