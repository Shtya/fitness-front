import test from 'node:test';
import assert from 'node:assert/strict';
import { alignCodes, colourVerseWords, countRules, tajweedChars } from './tajweed-align.js';

// Real verses: quran.com text_uthmani_tajweed (h) and the mushaf page's words, text_qpc_hafs (w).
const V = {
	'1:7': {"h":"صِر<tajweed class=madda_normal>َٲ</tajweed>طَ <tajweed class=ham_wasl>ٱ</tajweed>لَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ <tajweed class=ham_wasl>ٱ</tajweed>لْمَغْضُوبِ عَلَيْهِمْ وَلَا <tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>ضّ<tajweed class=madda_necessary>َا</tajweed>ٓلّ<tajweed class=madda_permissible>ِي</tajweed>نَ <span class=end>٧</span>","w":["صِرَٰطَ","ٱلَّذِينَ","أَنۡعَمۡتَ","عَلَيۡهِمۡ","غَيۡرِ","ٱلۡمَغۡضُوبِ","عَلَيۡهِمۡ","وَلَا","ٱلضَّآلِّينَ"]},
	'2:10': {"h":"فِى قُلُوبِه<tajweed class=idgham_shafawi>ِم م</tajweed>َّرَ<tajweed class=ikhafa>ضٌ ف</tajweed>َزَادَهُمُ <tajweed class=ham_wasl>ٱ</tajweed>للَّهُ مَرَ<tajweed class=idgham_ghunnah>ضًا‌ۖ و</tajweed>َلَهُمْ عَذَابٌ أَلِي<tajweed class=iqlab>مُۢ ب</tajweed>ِمَا كَانُو<tajweed class=slnt>اْ</tajweed> يَكْذِب<tajweed class=madda_permissible>ُو</tajweed>نَ <span class=end>١٠</span>","w":["فِي","قُلُوبِهِم","مَّرَضٞ","فَزَادَهُمُ","ٱللَّهُ","مَرَضٗاۖ","وَلَهُمۡ","عَذَابٌ","أَلِيمُۢ","بِمَا","كَانُواْ","يَكۡذِبُونَ"]},
	'2:5': {"h":"أُ<tajweed class=slnt>وْ</tajweed>لَ<tajweed class=madda_obligatory>ـٰٓ</tajweed>ئِكَ عَلَىٰ هُ<tajweed class=idgham_ghunnah>دًى م</tajweed>ّ<tajweed class=idgham_wo_ghunnah>ِن ر</tajweed>َّبِّهِمْ‌ۖ وَأُ<tajweed class=slnt>وْ</tajweed>لَ<tajweed class=madda_obligatory>ـٰٓ</tajweed>ئِكَ هُمُ <tajweed class=ham_wasl>ٱ</tajweed>لْمُفْلِح<tajweed class=madda_permissible>ُو</tajweed>نَ <span class=end>٥</span>","w":["أُوْلَٰٓئِكَ","عَلَىٰ","هُدٗى","مِّن","رَّبِّهِمۡۖ","وَأُوْلَٰٓئِكَ","هُمُ","ٱلۡمُفۡلِحُونَ"]},
};
const show = runs => runs.map(word => word.map(r => (r.r ? `[${r.r}:${r.t}]` : r.t)).join(''));

test('the tajweed markup becomes letters with their rule; the ayah number is dropped', () => {
	const chars = tajweedChars('بِسْمِ <tajweed class=ham_wasl>ٱ</tajweed>للَّهِ <span class=end>١</span>');
	assert.equal(chars.map(c => c.ch).join(''), 'بِسْمِ ٱللَّهِ');
	assert.deepEqual(chars.filter(c => c.code).map(c => [c.ch, c.code]), [['ٱ', 'h']]);
});

test('rules land on the page words, whose text never changes', () => {
	for (const v of Object.values(V)) {
		const runs = colourVerseWords(v.h, v.w);
		assert.ok(runs, 'lined up');
		assert.deepEqual(runs.map(w => w.map(r => r.t).join('')), v.w);
	}
});

test('al-Fatihah 7: hamzat al-wasl, lam shamsiyyah and the madds', () => {
	const out = show(colourVerseWords(V['1:7'].h, V['1:7'].w));
	assert.equal(out[1], '[h:ٱ]' + V['1:7'].w[1].slice(1));
	assert.match(out[8], /^\[h:ٱ\]\[l:ل\]ض\p{M}+\[m:ا\p{M}*\]/u);
	assert.match(out[8], /\[p:ي\]نَ$/);
	assert.equal(out[2], V['1:7'].w[2]); // nothing to colour
});

test('rules that cross into the next word colour both sides (idgham, ikhfa, iqlab)', () => {
	const out = show(colourVerseWords(V['2:10'].h, V['2:10'].w));
	assert.equal(out[1], 'قُلُوبِهِ[w:م]'); // the kasra stays with its letter
	assert.match(out[2], /^\[w:م\p{M}+\]/u);
	assert.match(out[2], /\[f:ضٞ\]$/); // the printed tanween form still lines up
	assert.match(out[3], /^\[f:ف\p{M}+\]/u);
	assert.match(out[8], /\[i:مُۢ\]$/);
	assert.match(out[9], /^\[i:ب\p{M}+\]/u);
	assert.equal(out[10], 'كَانُو[s:اْ]');
});

test('look-alike signs count as the same letter', () => {
	// sukun ↔ the printed sukun, alef maksura ↔ dotless yeh
	const codes = alignCodes(tajweedChars('عَلَيْ<tajweed class=qalaqah>هِ</tajweed> فِى'), 'عَلَيۡهِ فِي');
	assert.equal(codes.filter(Boolean).length, 2);
});

test('text that has nothing to do with the markup is not coloured', () => {
	assert.equal(colourVerseWords('<tajweed class=ikhafa>نْ</tajweed>', ['قُلۡ', 'هُوَ', 'ٱللَّهُ', 'أَحَدٌ']), null);
	assert.equal(colourVerseWords('', ['x']), null);
});

test('rule counts: one per word that carries it', () => {
	const runs = colourVerseWords(V['2:10'].h, V['2:10'].w);
	const c = countRules(runs);
	assert.equal(c.w, 2);
	assert.equal(c.i, 2);
	assert.equal(c.h, 1);
});

test('a coloured piece never starts with a mark (Safari would float it away from its letter)', () => {
	for (const v of Object.values(V)) {
		for (const word of colourVerseWords(v.h, v.w)) {
			for (const run of word) assert.doesNotMatch(run.t, /^\p{M}/u, JSON.stringify(word));
		}
	}
});

test('a small madd mark colours the letter it sits on', () => {
	const out = show(colourVerseWords(V['1:7'].h, V['1:7'].w));
	assert.equal(out[0], 'صِ[n:رَٰ]طَ');
});
