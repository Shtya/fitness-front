/*
 * Tajweed colours for the mushaf's own words.
 *
 * quran.com marks every rule in `text_uthmani_tajweed` (one HTML string per verse:
 * `<tajweed class=ikhafa>نْ</tajweed>`). That string is written a little differently from the
 * page's words (`text_uthmani`): another sukun sign, a missing small mīm, a ZWNJ for a space…
 * So the rules are carried over letter by letter: both texts are lined up (edit distance, with
 * look-alike signs counted as equal), and every letter of the page's word takes the rule of the
 * letter it lines up with. The words on the page never change; only their colour does.
 */

/** quran.com class → rule code in ../../quran-revision/tajweed.js (TAJWEED_RULES). */
export const TAJWEED_CLASS_TO_CODE = {
	ham_wasl: 'h',
	slnt: 's',
	laam_shamsiyah: 'l',
	madda_normal: 'n',
	madda_permissible: 'p',
	madda_necessary: 'm',
	madda_obligatory: 'o',
	qalaqah: 'q',
	ikhafa_shafawi: 'c',
	ikhafa: 'f',
	idgham_shafawi: 'w',
	iqlab: 'i',
	idgham_ghunnah: 'a',
	idgham_wo_ghunnah: 'u',
	idgham_mutajanisayn: 'd',
	idgham_mutaqaribayn: 'b',
	ghunnah: 'g',
};

const decode = s =>
	String(s)
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');

/** HTML → [{ ch, code }] (the verse number span dropped). */
export function tajweedChars(html) {
	const src = String(html || '').replace(/<span class=["']?end["']?>[\s\S]*?<\/span>/g, '');
	const out = [];
	const stack = [];
	const re = /<(\/?)([a-z]+)([^>]*)>|([^<]+)/gi;
	let m;
	while ((m = re.exec(src))) {
		if (m[4] != null) {
			const code = stack.length ? stack[stack.length - 1] : null;
			for (const ch of decode(m[4])) out.push({ ch, code });
		} else if (m[1]) {
			stack.pop();
		} else {
			const cls = /class=["']?([a-z_-]+)/i.exec(m[3] || '');
			stack.push((cls && TAJWEED_CLASS_TO_CODE[cls[1]]) || null);
		}
	}
	// trim outer spaces
	while (out.length && /\s/.test(out[0].ch)) out.shift();
	while (out.length && /\s/.test(out[out.length - 1].ch)) out.pop();
	return out;
}

/** Signs written differently in the two texts but standing for the same thing. */
const SAME = {
	'ٲ': 'ٰ', // alef with wavy hamza ↔ superscript alef
	'ْ': '۟', // sukun ↔ small high rounded zero
	'۠': '۟',
	'‌': ' ', // ZWNJ ↔ space
	' ': ' ',
};
const key = ch => SAME[ch] || ch;
const isMark = ch => /\p{M}/u.test(ch);

/**
 * Rule code per character of `target` (the page's text, words joined with one space), taken
 * from the tajweed characters lined up with it. Returns an array as long as [...target].
 */
export function alignCodes(source, target) {
	const a = source;
	const b = [...target];
	const n = a.length;
	const m = b.length;
	const w = m + 1;
	const cost = new Uint32Array((n + 1) * w);
	for (let j = 0; j <= m; j += 1) cost[j] = j;
	for (let i = 1; i <= n; i += 1) {
		cost[i * w] = i;
		const ka = key(a[i - 1].ch);
		for (let j = 1; j <= m; j += 1) {
			const sub = cost[(i - 1) * w + j - 1] + (ka === key(b[j - 1]) ? 0 : 1);
			const del = cost[(i - 1) * w + j] + 1;
			const ins = cost[i * w + j - 1] + 1;
			cost[i * w + j] = sub < del ? (sub < ins ? sub : ins) : del < ins ? del : ins;
		}
	}
	const codes = new Array(m).fill(null);
	const from = new Array(m).fill(false); // lined up with a source character
	let i = n;
	let j = m;
	while (i > 0 && j > 0) {
		const here = cost[i * w + j];
		const same = key(a[i - 1].ch) === key(b[j - 1]);
		if (here === cost[(i - 1) * w + j - 1] + (same ? 0 : 1)) {
			codes[j - 1] = a[i - 1].code;
			from[j - 1] = true;
			i -= 1;
			j -= 1;
		} else if (here === cost[(i - 1) * w + j] + 1) {
			i -= 1;
		} else {
			j -= 1;
		}
	}
	// A sign only the page has (a small mīm, an extra tanwīn form) follows its letter's rule.
	for (let k = 0; k < m; k += 1) {
		if (!from[k] && isMark(b[k]) && k > 0) codes[k] = codes[k - 1];
	}
	return codes;
}

/** Small marks that stand for a letter of madd (dagger alef, small waw / yeh, maddah). */
const LETTER_MARKS = new Set(['\u0670', '\u06E5', '\u06E6', '\u06E7', '\u0653']);

/**
 * One word as [{ t, r }] runs (r: rule code or null), cut only between whole letters: a letter
 * keeps its own marks. Safari shapes every coloured piece on its own, so a vowel split from its
 * letter showed as a floating mark. A letter takes its own rule, or the rule of a small madd mark
 * on it (رَٰ: the dagger alef is the madd); a harakah's rule alone does not colour the letter.
 */
function runs(chars, codes) {
	const clusters = [];
	chars.forEach((ch, k) => {
		const last = clusters[clusters.length - 1];
		if (last && isMark(ch)) {
			last.t += ch;
			if (!last.base && codes[k] && LETTER_MARKS.has(ch)) last.mark = last.mark || codes[k];
			return;
		}
		clusters.push({ t: ch, base: codes[k] || null, mark: null });
	});
	const out = [];
	clusters.forEach(c => {
		const r = c.base || c.mark || null;
		const last = out[out.length - 1];
		if (last && last.r === r) last.t += c.t;
		else out.push({ t: c.t, r });
	});
	return out;
}

/**
 * The verse's words (page text) split into coloured runs, or null when the two texts could
 * not be lined up well enough to trust (the page then shows that verse uncoloured).
 */
export function colourVerseWords(html, words) {
	const list = (words || []).map(w => String(w || ''));
	if (!list.length) return null;
	const source = tajweedChars(html);
	if (!source.length) return null;
	const target = list.join(' ');
	const codes = alignCodes(source, target);
	const chars = [...target];
	// Trust check: almost all letters (not signs) must line up with the same letter.
	let letters = 0;
	let sameLetters = 0;
	const srcKeys = source.map(s => key(s.ch)).join('');
	if (Math.abs(srcKeys.length - chars.length) > Math.max(12, chars.length * 0.25)) return null;
	chars.forEach(ch => {
		if (!isMark(ch) && ch !== ' ') letters += 1;
	});
	const sourceLetters = source.filter(s => !isMark(s.ch) && !/\s/.test(s.ch)).length;
	sameLetters = Math.min(letters, sourceLetters);
	if (!letters || sameLetters / letters < 0.9) return null;
	const out = [];
	let start = 0;
	list.forEach(word => {
		const len = [...word].length;
		out.push(runs(chars.slice(start, start + len), codes.slice(start, start + len)));
		start += len + 1;
	});
	return out;
}

/** Rule codes used in a set of coloured words, with how often each one appears. */
export function countRules(wordRuns) {
	const counts = {};
	for (const word of wordRuns || []) {
		if (!word) continue;
		const seen = new Set();
		for (const run of word) if (run.r && !seen.has(run.r)) seen.add(run.r);
		seen.forEach(code => {
			counts[code] = (counts[code] || 0) + 1;
		});
	}
	return counts;
}
