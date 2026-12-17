/*
 * Pure helpers for the tajweed view (no React): keeping Arabic letters joined across colours,
 * and saying what a rule does in one exact word ("نون ساكنة وبعدها «ف» ← إخفاء").
 */

export const ZWJ = '‍';

const isMark = ch => /\p{M}/u.test(ch);
const isSpace = ch => /\s/.test(ch);

/** Letters that join to the letter after them (Unicode dual-joining), plus the tatweel. */
const DUAL = new Set([...'بتثجحخسشصضطظعغفقكلمنهيىئـٮڡٯڤڨکگی']);
/** Arabic letters that join to the letter before them (all but the hamza on the line). */
const joinsBefore = ch => /[آ-يٱ-ۓە]/.test(ch);

const lastBase = t => {
	const a = [...t];
	for (let i = a.length - 1; i >= 0; i -= 1) if (!isMark(a[i]) && a[i] !== ZWJ) return a[i];
	return '';
};
const firstBase = t => {
	for (const ch of t) if (!isMark(ch) && ch !== ZWJ) return ch;
	return '';
};

/**
 * Safari (iPhone) shapes each coloured piece of a word on its own, so the letters on both sides of
 * a colour change came out in their unjoined forms (the word fell apart). A zero-width joiner on
 * both sides of the cut tells it the letters connect. Added only where they really connect.
 * @returns the same runs with { t } carrying the joiners.
 */
export function joinRuns(runs) {
	const out = runs.map(r => ({ ...r }));
	for (let i = 0; i < out.length - 1; i += 1) {
		const a = out[i].t;
		const b = out[i + 1].t;
		if (DUAL.has(lastBase(a)) && joinsBefore(firstBase(b))) {
			out[i].t = a + ZWJ;
			out[i + 1].t = ZWJ + b;
		}
	}
	return out;
}

/* ───────── what the rule does in this word ───────── */

const TANWEEN = /[ً-ࣰٍٖٗٞ-ࣲ]/;
const letters = t => [...String(t || '')].filter(ch => !isMark(ch) && !isSpace(ch) && ch !== ZWJ && ch !== 'ـ');
const HAMZAS = new Set([...'أإءؤئآ']);

function maddName(text, ar) {
	if (/ٰ/.test(text)) return ar ? 'الألف الصغيرة' : 'The small alif';
	if (/ۥ/.test(text)) return ar ? 'الواو الصغيرة' : 'The small wāw';
	if (/ۦ|ۧ/.test(text)) return ar ? 'الياء الصغيرة' : 'The small yāʾ';
	const l = letters(text).reverse().find(ch => 'اوىيآ'.includes(ch));
	if (l === 'ا' || l === 'آ') return ar ? 'ألف المد' : 'The madd alif';
	if (l === 'و') return ar ? 'واو المد' : 'The madd wāw';
	if (l === 'ي' || l === 'ى') return ar ? 'ياء المد' : 'The madd yāʾ';
	return ar ? 'حرف المد' : 'The madd letter';
}

/**
 * One sentence on what `code` does in this word.
 * @param code rule code (TAJWEED_RULES)
 * @param ctx { runs, prev, next, nextText } — this word's runs, the runs of the words before and
 *        after it (or null), and the plain text of the next word
 */
export function explainHere(code, ctx, ar = true) {
	const runs = ctx?.runs || [];
	const idx = runs.map((r, i) => (r.r === code ? i : -1)).filter(i => i >= 0);
	if (!idx.length) return '';
	const text = idx.map(i => runs[i].t).join('');
	const endsHere = idx[idx.length - 1] === runs.length - 1;
	const startsHere = idx[0] === 0;
	const nextRun = endsHere && ctx.next?.[0]?.r === code ? ctx.next[0].t : '';
	const prevRun = startsHere && ctx.prev?.length && ctx.prev[ctx.prev.length - 1].r === code ? ctx.prev[ctx.prev.length - 1].t : '';
	// the rule's two sides: the letter it starts on, and the letter that causes it
	const source = prevRun || text;
	const trigger = nextRun ? letters(nextRun)[0] : prevRun ? letters(text)[0] : letters(text).slice(-1)[0];
	const b0 = letters(text)[0] || '';
	const after = (() => {
		const i = idx[idx.length - 1] + 1;
		return i < runs.length ? letters(runs[i].t)[0] : letters(ctx.nextText || '')[0];
	})();
	const tanween = TANWEEN.test(source);
	const src = tanween ? (ar ? 'تنوين' : 'Tanwīn') : ar ? 'نون ساكنة' : 'A silent nūn';
	const then = tanween ? 'وبعده' : 'وبعدها';
	const madd = maddName(text, ar);
	const t = trigger || '';
	switch (code) {
		case 'f':
			return ar ? `${src} ${then} «${t}» ← إخفاء: النون تستخبى ورا غنة حركتين.` : `${src} followed by «${t}» → ikhfāʾ: hide the nūn behind a 2-count ghunnah.`;
		case 'a':
			return ar ? `${src} ${then} «${t}» (من «ينمو») ← تدغم فيه بغنة حركتين.` : `${src} followed by «${t}» (one of ي ن م و) → merge into it with ghunnah.`;
		case 'u':
			return ar ? `${src} ${then} «${t}» ← تدغم فيه على طول من غير غنة.` : `${src} followed by «${t}» → merge into it, no ghunnah.`;
		case 'i':
			return ar ? `${src} ${then} «ب» ← النون تتقلب ميم مخفاة بغنة.` : `${src} followed by «ب» → turn it into a hidden mīm with ghunnah.`;
		case 'c':
			return ar ? 'ميم ساكنة وبعدها «ب» ← نخفي الميم بغنة والشفايف قريبة من بعض.' : 'A silent mīm followed by «ب» → hide the mīm with ghunnah, lips nearly closed.';
		case 'w':
			return ar ? 'ميم ساكنة وبعدها «م» ← يبقوا ميم واحدة مشددة بغنة.' : 'A silent mīm followed by «م» → one doubled mīm with ghunnah.';
		case 'g':
			return ar ? `«${b0}» مشددة ← غنة كاملة حركتين.` : `«${b0}» with shaddah → a full 2-count ghunnah.`;
		case 'q':
			return ar ? `«${b0}» ساكنة وهي من «قطب جد» ← قلقلها نطة خفيفة.` : `«${b0}» is silent and one of «قطب جد» → give it a light bounce.`;
		case 'n':
			return ar ? `${madd} ← مد طبيعي: حركتين بس.` : `${madd} → natural madd: just 2 counts.`;
		case 'p': {
			const nextFirst = letters(ctx.nextText || '')[0];
			if (endsHere && nextFirst && HAMZAS.has(nextFirst)) {
				return ar ? `${madd} آخر الكلمة، والكلمة اللي بعدها أولها همزة ← مد منفصل: ٢ أو ٤ أو ٥ حركات.` : `${madd} ends the word and the next starts with a hamza → separated madd: 2, 4 or 5 counts.`;
			}
			return ar ? `${madd} قبل الحرف اللي بتقف عليه ← مد عارض للسكون: ٢ أو ٤ أو ٦ لو وقفت، وحركتين لو وصلت.` : `${madd} before the letter you stop on → 2, 4 or 6 counts when you stop; 2 when you carry on.`;
		}
		case 'o':
			return ar ? `${madd} وبعده همزة في نفس الكلمة ← مد متصل واجب: ٤ أو ٥ حركات.` : `${madd} with a hamza after it in the same word → required madd: 4 or 5 counts.`;
		case 'm':
			return ar ? `${madd} وبعده حرف ساكن أو مشدد ← مد لازم: ٦ حركات بالظبط.` : `${madd} followed by a silent or doubled letter → necessary madd: exactly 6 counts.`;
		case 'h':
			return ar ? '«ٱ» همزة وصل ← بتتنطق لو بدأت من الكلمة دي، وبتسقط لو وصلتها باللي قبلها.' : '«ٱ» is a connecting hamza → said when you start on this word, dropped when you join it to the one before.';
		case 'l':
			return ar ? `«ل» لام شمسية ← متتنطقش، والحرف اللي بعدها${after ? ` «${after}»` : ''} بيتشدد.` : `«ل» is a sun lām → not said; the letter after it${after ? ` «${after}»` : ''} is doubled.`;
		case 's':
			return ar ? `«${b0}» مكتوبة بس مش بتتنطق.` : `«${b0}» is written but not read.`;
		case 'd':
			return ar ? `«${letters(source)[0] || b0}» تدغم في «${t}» لأنهم من نفس المخرج.` : `«${letters(source)[0] || b0}» merges into «${t}»: same point of articulation.`;
		case 'b':
			return ar ? `«${letters(source)[0] || b0}» تدغم في «${t}» لأنهم قريبين في المخرج.` : `«${letters(source)[0] || b0}» merges into «${t}»: close points of articulation.`;
		default:
			return '';
	}
}

/** Rule codes in a word, in the order they appear. */
export function codesInWord(runs) {
	const out = [];
	for (const r of runs || []) if (r.r && !out.includes(r.r)) out.push(r.r);
	return out;
}
