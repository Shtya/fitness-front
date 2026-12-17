import test from 'node:test';
import assert from 'node:assert/strict';
import { colourVerseWords } from './tajweed-align.js';
import { ZWJ, codesInWord, explainHere, joinRuns } from './tajweed-explain.js';

// Real verses: quran.com tajweed markup (h) and the mushaf page's words (w).
const V = { '2:10': {"h":"فِى قُلُوبِه<tajweed class=idgham_shafawi>ِم م</tajweed>َّرَ<tajweed class=ikhafa>ضٌ ف</tajweed>َزَادَهُمُ <tajweed class=ham_wasl>ٱ</tajweed>للَّهُ مَرَ<tajweed class=idgham_ghunnah>ضًا‌ۖ و</tajweed>َلَهُمْ عَذَابٌ أَلِي<tajweed class=iqlab>مُۢ ب</tajweed>ِمَا كَانُو<tajweed class=slnt>اْ</tajweed> يَكْذِب<tajweed class=madda_permissible>ُو</tajweed>نَ <span class=end>١٠</span>","w":["فِي","قُلُوبِهِم","مَّرَضٞ","فَزَادَهُمُ","ٱللَّهُ","مَرَضٗاۖ","وَلَهُمۡ","عَذَابٌ","أَلِيمُۢ","بِمَا","كَانُواْ","يَكۡذِبُونَ"]}, '1:7': {"h":"صِر<tajweed class=madda_normal>َٲ</tajweed>طَ <tajweed class=ham_wasl>ٱ</tajweed>لَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ <tajweed class=ham_wasl>ٱ</tajweed>لْمَغْضُوبِ عَلَيْهِمْ وَلَا <tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>ضّ<tajweed class=madda_necessary>َا</tajweed>ٓلّ<tajweed class=madda_permissible>ِي</tajweed>نَ <span class=end>٧</span>","w":["صِرَٰطَ","ٱلَّذِينَ","أَنۡعَمۡتَ","عَلَيۡهِمۡ","غَيۡرِ","ٱلۡمَغۡضُوبِ","عَلَيۡهِمۡ","وَلَا","ٱلضَّآلِّينَ"]} };
const words = k => colourVerseWords(V[k].h, V[k].w);
const ctxAt = (k, i) => {
	const all = words(k);
	return { runs: all[i], prev: all[i - 1] || null, next: all[i + 1] || null, nextText: V[k].w[i + 1] || '' };
};

test('a joiner goes on both sides of a colour change between two joining letters', () => {
	const out = joinRuns([{ t: 'شَ', r: null }, { t: 'يۡ', r: 'n' }, { t: 'ءٖ', r: null }]);
	assert.equal(out[0].t, 'شَ' + ZWJ); // ش joins to ي
	assert.equal(out[1].t, ZWJ + 'يۡ'); // ي does not join to the hamza on the line
	assert.equal(out[2].t, 'ءٖ');
});

test('no joiner after a letter that never joins forward (ا د ذ ر ز و)', () => {
	const out = joinRuns([{ t: 'كَانُو', r: null }, { t: 'اْ', r: 's' }]);
	assert.equal(out[0].t, 'كَانُو');
	assert.equal(out[1].t, 'اْ');
});

test('the text of a word is unchanged once the joiners are taken out', () => {
	for (const k of Object.keys(V)) {
		words(k).forEach((runs, i) => {
			assert.equal(joinRuns(runs).map(r => r.t).join('').replaceAll(ZWJ, ''), V[k].w[i]);
		});
	}
});

test('ikhfa: names the tanween and the letter after it', () => {
	const ctx = ctxAt('2:10', 2); // مَّرَضٞ فَزَادَهُمُ
	assert.ok(codesInWord(ctx.runs).includes('f'));
	const line = explainHere('f', ctx, true);
	assert.match(line, /^تنوين وبعده «ف»/);
	assert.match(explainHere('f', ctx, false), /^Tanwīn followed by «ف»/);
});

test('the second word of a rule names the same letters', () => {
	const ctx = ctxAt('2:10', 3); // فَزَادَهُمُ — the ف that causes the ikhfa
	assert.match(explainHere('f', ctx, true), /«ف»/);
});

test('iqlab, idgham shafawi and the silent alif', () => {
	assert.match(explainHere('i', ctxAt('2:10', 8), true), /«ب»/);
	assert.match(explainHere('w', ctxAt('2:10', 1), true), /^ميم ساكنة وبعدها «م»/);
	assert.match(explainHere('s', ctxAt('2:10', 10), true), /^«ا» مكتوبة/);
});

test('permissible madd at the end of an ayah is the madd before a stop', () => {
	assert.match(explainHere('p', ctxAt('2:10', 11), true), /عارض للسكون/);
});

test('lam shamsiyyah names the doubled letter after it', () => {
	assert.match(explainHere('l', ctxAt('1:7', 8), true), /«ض»/);
});

test('a silent nun is feminine in the Arabic sentence, a tanween masculine', () => {
	const ctx = { runs: [{ t: 'مِ', r: null }, { t: 'ن', r: 'f' }], next: [{ t: 'تَ', r: 'f' }, { t: 'حۡتِهَا', r: null }], prev: null, nextText: 'تَحۡتِهَا' };
	assert.match(explainHere('f', ctx, true), /^نون ساكنة وبعدها «ت»/);
});
