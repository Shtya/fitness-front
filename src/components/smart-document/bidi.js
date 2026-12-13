/*
 * Bidirectional text helpers for documents that mix Arabic and English (technical notes,
 * lecture write-ups). Pure functions — the editor turns their results into decorations, so
 * the saved Markdown / HTML is never touched.
 */

export const DIRECTIONS = ['auto', 'rtl', 'ltr'];

const RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const LTR_CHAR = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;

/** Direction of the first strong character ('rtl' | 'ltr'), or null when there is none (digits, emoji…). */
export function firstStrongDir(text) {
	for (const ch of String(text || '')) {
		if (RTL_CHAR.test(ch)) return 'rtl';
		if (LTR_CHAR.test(ch)) return 'ltr';
	}
	return null;
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’_.-]*/gu;

/**
 * The direction a block reads in. Arabic notes often open with an English term ("Router بيوصل…",
 * "Restricted = سري…"), so the first word alone does not decide: a block with a real share of
 * Arabic words is Arabic. In an Arabic document (`docDir` 'rtl') about a third is enough; in an
 * English one Arabic has to be the majority, so a quoted word does not flip the sentence.
 * Returns null when there are no letters.
 */
export function textDirection(text, docDir = 'rtl') {
	const first = firstStrongDir(text);
	if (first !== 'ltr') return first;
	let arabic = 0;
	let latin = 0;
	for (const [word] of String(text).matchAll(WORD)) {
		const dir = firstStrongDir(word);
		if (dir === 'rtl') arabic += 1;
		else if (dir === 'ltr') latin += 1;
	}
	const share = arabic / (arabic + latin || 1);
	return (docDir === 'rtl' ? share >= 0.3 : share > 0.5) ? 'rtl' : 'ltr';
}

export function normalizeDirection(value) {
	return DIRECTIONS.includes(value) ? value : 'auto';
}

// A run of English: words joined by spaces or by the punctuation that lives inside terms
// (TCP/IP, node.js, C++, C#, e-mail, it's), or by a sign with English on both sides
// ("Status = Public", "A → B", "Hello, world"). Trailing sentence punctuation stays outside.
const LATIN_RUN = /[A-Za-zÀ-ɏ][\wÀ-ɏ'’.+#/&-]*(?:(?:[ \t]*[=+<>→←↔×*:,;&|–—-]+[ \t]*|[ \t]+)[A-Za-z0-9À-ɏ][\wÀ-ɏ'’.+#/&-]*)*/g;
const ARABIC_RUN = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿][؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿٠-٩ \t]*/g;
const TRAILING_PUNCT = /[\s.,:;!?'’/&-]+$/;

/**
 * Runs of the opposite script inside a block of direction `dir`: English inside an Arabic
 * paragraph, Arabic inside an English one. Each run is isolated so its punctuation, brackets
 * and neighbours keep their places. Returns [{ from, to, dir }] as string offsets.
 */
export function oppositeRuns(text, dir) {
	const source = String(text || '');
	const pattern = dir === 'rtl' ? LATIN_RUN : dir === 'ltr' ? ARABIC_RUN : null;
	if (!pattern) return [];
	const runs = [];
	pattern.lastIndex = 0;
	for (let m = pattern.exec(source); m; m = pattern.exec(source)) {
		const raw = m[0];
		const trimmed = raw.replace(TRAILING_PUNCT, '');
		// "C++" / "C#" keep their sign; everything else loses trailing sentence punctuation.
		const value = /[+#]$/.test(raw.trimEnd()) ? raw.trimEnd() : trimmed;
		if (value) runs.push({ from: m.index, to: m.index + value.length, dir: dir === 'rtl' ? 'ltr' : 'rtl' });
	}
	return runs;
}

/**
 * The number that opens a numbered heading or line ("11) …", "3. …", "٢- …") in an RTL block.
 * Isolated as one left-to-right unit, it shows exactly as typed on the start (right) side.
 * Returns { from, to } or null.
 */
export function numberedPrefix(text) {
	const m = /^(\s*)([0-9٠-٩۰-۹]+(?:[.)\-–:]|\s*\))(?:[0-9٠-٩.]*[.)])?)/.exec(String(text || ''));
	if (!m) return null;
	return { from: m[1].length, to: m[1].length + m[2].length };
}
