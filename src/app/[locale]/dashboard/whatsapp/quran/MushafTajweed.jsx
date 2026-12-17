'use client';

/**
 * Learn tajweed while memorising: the mushaf's letters take the colour of their rule.
 * - TajweedBar: the rule families on this page (with how many words carry each); tap one to
 *   colour only that family, so you can watch for one rule at a time.
 * - TajweedSheet: the guide — every colour, what it means, why it happens, how to read it.
 * - TajweedCard: tap a coloured letter → the rule(s) in that word, explained.
 * Rule texts come from ../../quran-revision/tajweed.js (shared with the revision page).
 */

import { Fragment, useEffect, useRef } from 'react';
import { BookOpenText, Focus, X } from 'lucide-react';
import { TAJWEED_RULES } from '../../quran-revision/tajweed';

/** Families in the order a learner meets them. */
export const TJ_GROUPS = [
	{ id: 'noon', codes: ['f', 'a', 'u', 'i'], ar: 'النون الساكنة والتنوين', arShort: 'النون والتنوين', en: 'Nūn sākinah & tanwīn', enShort: 'Nūn & tanwīn' },
	{ id: 'meem', codes: ['c', 'w'], ar: 'الميم الساكنة', arShort: 'الميم', en: 'Silent mīm', enShort: 'Mīm' },
	{ id: 'madd', codes: ['n', 'p', 'o', 'm'], ar: 'المدود', arShort: 'المدود', en: 'Madd (elongation)', enShort: 'Madd' },
	{ id: 'ghunnah', codes: ['g'], ar: 'الغنة', arShort: 'الغنة', en: 'Ghunnah', enShort: 'Ghunnah' },
	{ id: 'qalqalah', codes: ['q'], ar: 'القلقلة', arShort: 'القلقلة', en: 'Qalqalah', enShort: 'Qalqalah' },
	{ id: 'silent', codes: ['h', 'l', 's'], ar: 'حروف لا تُنطق', arShort: 'لا يُنطق', en: 'Written, not read', enShort: 'Silent' },
	{ id: 'other', codes: ['d', 'b'], ar: 'إدغام المتجانسين والمتقاربين', arShort: 'إدغام خاص', en: 'Special assimilation', enShort: 'Assimilation' },
];

export const TJ_GROUP_OF = Object.fromEntries(TJ_GROUPS.flatMap(g => g.codes.map(c => [c, g.id])));

/*
 * quran.com colours both kinds of "permissible" madd the same: the separated madd (letter of madd,
 * hamza in the next word) and the madd before a stop (يَكْذِبُونَ at the end of an ayah). The shared
 * text only explains the first, so the mushaf shows both.
 */
const OVERRIDE = {
	p: {
		nameAr: 'مد جائز',
		nameEn: 'Permissible madd',
		whyAr: 'نوعين بنفس اللون: منفصل (حرف المد آخر الكلمة والهمزة أول الكلمة اللي بعدها: «فِي أَنفُسِهِمْ»)، وعارض للسكون (حرف مد وبعده حرف بنقف عليه بالسكون، زي آخر الآية: «يَكْذِبُونَ»).',
		whyEn: 'Two kinds share this colour: separated (madd letter ends a word, hamza starts the next: «فِي أَنفُسِهِمْ»), and before a stop (a madd letter, then the letter you stop on, as at the end of an ayah: «يَكْذِبُونَ»).',
		tipAr: 'المنفصل: ٢ أو ٤ أو ٥ حركات. العارض للسكون (لو وقفت): ٢ أو ٤ أو ٦. المهم تثبت على نفس الطول في القراءة كلها.',
		tipEn: 'Separated: 2, 4 or 5 counts. Before a stop (when you stop): 2, 4 or 6. Keep the same length all through your recitation.',
		exampleAr: 'فِي أَنفُسِهِمْ · يَكْذِبُونَ',
		exampleEn: 'فِي أَنفُسِهِمْ · يَكْذِبُونَ',
	},
};

export function tjRule(code, ar) {
	const r = TAJWEED_RULES[code];
	if (!r) return null;
	const o = { ...r, ...(OVERRIDE[code] || {}) };
	return {
		code,
		color: r.color,
		group: TJ_GROUP_OF[code],
		name: ar ? o.nameAr : o.nameEn,
		meaning: ar ? o.meaningAr : o.meaningEn,
		why: ar ? o.whyAr : o.whyEn,
		tip: ar ? o.tipAr : o.tipEn,
		example: ar ? o.exampleAr : o.exampleEn,
	};
}

export const TJ_TEXT = {
	ar: {
		toggle: 'ألوان التجويد',
		all: 'الكل',
		guide: 'دليل الألوان',
		guideIntro: 'كل لون في المصحف معناه حكم. اقرأ الحكم هنا، وبعدين دوّر عليه في الصفحة وانت بتحفظ.',
		howTitle: 'إزاي تستخدمه',
		howBody: 'اضغط على أي كلمة فيها لون يشرحلك حكمها. اختار عائلة من الشريط فوق عشان تلوّن هي بس وتركّز عليها.',
		meaning: 'يعني إيه',
		why: 'ليه هنا',
		tip: 'إزاي تقرأه',
		example: 'مثال',
		onPage: n => `${n} في الصفحة`,
		notOnPage: 'مش في الصفحة دي',
		focusOn: 'ركّز على العائلة دي',
		focusOff: 'لوّن كل الأحكام',
		focusing: name => `بتلوّن ${name} بس`,
		close: 'إغلاق',
		loading: 'بنجهّز ألوان الصفحة…',
		failed: 'ألوان الصفحة دي محتاجة إنترنت أول مرة.',
		retry: 'حاول تاني',
		wordRules: 'الأحكام في الكلمة دي',
	},
	en: {
		toggle: 'Tajweed colours',
		all: 'All',
		guide: 'Colour guide',
		guideIntro: 'Each colour on the page is a rule. Read it here, then look for it on the page as you memorise.',
		howTitle: 'How to use it',
		howBody: 'Tap any word with colour to see its rule. Pick a family in the bar above to colour only that one and focus on it.',
		meaning: 'What it is',
		why: 'Why here',
		tip: 'How to read it',
		example: 'Example',
		onPage: n => `${n} on this page`,
		notOnPage: 'Not on this page',
		focusOn: 'Focus on this family',
		focusOff: 'Colour every rule',
		focusing: name => `Colouring ${name} only`,
		close: 'Close',
		loading: 'Preparing this page’s colours…',
		failed: 'This page’s colours need the internet the first time.',
		retry: 'Try again',
		wordRules: 'Rules in this word',
	},
};

/** How many words on the page carry each family (a word with two rules of one family counts once). */
export function groupCounts(counts) {
	const out = {};
	for (const g of TJ_GROUPS) out[g.id] = g.codes.reduce((n, c) => n + (counts?.[c] || 0), 0);
	return out;
}

/** The runs of one word, coloured (or plain when the family is not the one in focus). */
export function TajweedWord({ runs, focus }) {
	return runs.map((run, i) => {
		if (!run.r) return <Fragment key={i}>{run.t}</Fragment>;
		const rule = TAJWEED_RULES[run.r];
		const group = TJ_GROUP_OF[run.r];
		const dim = focus && group !== focus;
		return (
			<span key={i} className={dim ? 'mr-tj is-dim' : 'mr-tj'} data-r={run.r} data-g={group} style={dim ? undefined : { '--tj': rule?.color }}>
				{run.t}
			</span>
		);
	});
}

export function TajweedBar({ ar, fmt, state, focus, onFocus, onGuide, onRetry, chrome }) {
	const tx = ar ? TJ_TEXT.ar : TJ_TEXT.en;
	const counts = groupCounts(state?.counts);
	const shown = TJ_GROUPS.filter(g => counts[g.id] || g.id === focus);
	const tab = chrome ? 0 : -1;
	const scroller = useRef(null);
	// the family in focus (picked from a word card) scrolls into view inside the bar only
	useEffect(() => {
		const box = scroller.current;
		const chip = box?.querySelector('.mr-tjchip.is-on');
		if (!chip) return;
		const b = box.getBoundingClientRect();
		const r = chip.getBoundingClientRect();
		if (r.left < b.left || r.right > b.right) box.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
	}, [focus, state]);
	return (
		<div className="mr-tjbar" role="toolbar" aria-label={tx.toggle}>
			<button type="button" className="mr-tjbar-guide" onClick={onGuide} aria-label={tx.guide} title={tx.guide} tabIndex={tab}>
				<BookOpenText size={15} strokeWidth={2.3} />
			</button>
			<div className="mr-tjbar-scroll" ref={scroller}>
				{state?.error ? (
					<span className="mr-tjbar-msg">
						{tx.failed}{' '}
						<button type="button" onClick={onRetry} tabIndex={tab}>
							{tx.retry}
						</button>
					</span>
				) : !state ? (
					<span className="mr-tjbar-msg">{tx.loading}</span>
				) : (
					<>
						<button type="button" className={focus ? 'mr-tjchip' : 'mr-tjchip is-on'} onClick={() => onFocus('')} aria-pressed={!focus} tabIndex={tab}>
							{tx.all}
						</button>
						{shown.map(g => (
							<button
								key={g.id}
								type="button"
								className={focus === g.id ? 'mr-tjchip is-on' : 'mr-tjchip'}
								onClick={() => onFocus(focus === g.id ? '' : g.id)}
								aria-pressed={focus === g.id}
								tabIndex={tab}
							>
								<span className="mr-tjdots" aria-hidden="true">
									{[...new Set(g.codes.map(c => TAJWEED_RULES[c]?.color))].map(c => (
										<i key={c} style={{ background: c }} />
									))}
								</span>
								<span>{ar ? g.arShort : g.enShort}</span>
								<b>{fmt(counts[g.id] || 0)}</b>
							</button>
						))}
					</>
				)}
			</div>
		</div>
	);
}

function RuleBlock({ rule, tx, count, fmt }) {
	return (
		<article className="mr-tjrule" style={{ '--tj': rule.color }}>
			<header>
				<i className="mr-tjsw" aria-hidden="true" />
				<b>{rule.name}</b>
				{count != null ? <small className={count ? '' : 'is-none'}>{count ? tx.onPage(fmt(count)) : tx.notOnPage}</small> : null}
			</header>
			<dl>
				<div>
					<dt>{tx.meaning}</dt>
					<dd>{rule.meaning}</dd>
				</div>
				<div>
					<dt>{tx.why}</dt>
					<dd>{rule.why}</dd>
				</div>
				<div className="is-tip">
					<dt>{tx.tip}</dt>
					<dd>{rule.tip}</dd>
				</div>
			</dl>
			{rule.example ? (
				<p className="mr-tjex">
					<span>{tx.example}</span>
					<em lang="ar" dir="rtl">
						{rule.example}
					</em>
				</p>
			) : null}
		</article>
	);
}

export function TajweedSheet({ ar, fmt, counts, focus, onFocus, onClose, openGroup }) {
	const tx = ar ? TJ_TEXT.ar : TJ_TEXT.en;
	const per = groupCounts(counts);
	return (
		<div className="mr-sheet-wrap" dir={ar ? 'rtl' : 'ltr'}>
			<button type="button" className="mr-sheet-scrim" aria-label={tx.close} onClick={onClose} />
			<section className="mr-sheet mr-tjsheet" role="dialog" aria-modal="true" aria-label={tx.guide}>
				<header className="mr-sheet-head">
					<span className="mr-grabber" aria-hidden="true" />
					<h2 className="mr-sheet-title">{tx.guide}</h2>
					<button type="button" className="mr-ic" onClick={onClose} aria-label={tx.close}>
						<X size={20} />
					</button>
				</header>
				<div className="mr-tjsheet-body">
					<p className="mr-tjsheet-intro">{tx.guideIntro}</p>
					<p className="mr-tjsheet-how">
						<b>{tx.howTitle}</b>
						<span>{tx.howBody}</span>
					</p>
					{TJ_GROUPS.map(g => (
						<details key={g.id} className="mr-tjgroup" open={openGroup ? openGroup === g.id : Boolean(per[g.id])}>
							<summary>
								<span className="mr-tjdots" aria-hidden="true">
									{[...new Set(g.codes.map(c => TAJWEED_RULES[c]?.color))].map(c => (
										<i key={c} style={{ background: c }} />
									))}
								</span>
								<b>{ar ? g.ar : g.en}</b>
								<small>{per[g.id] ? tx.onPage(fmt(per[g.id])) : tx.notOnPage}</small>
							</summary>
							<button type="button" className={focus === g.id ? 'mr-tjfocus is-on' : 'mr-tjfocus'} onClick={() => onFocus(focus === g.id ? '' : g.id)}>
								<Focus size={15} strokeWidth={2.3} />
								{focus === g.id ? tx.focusOff : tx.focusOn}
							</button>
							{g.codes.map(code => {
								const rule = tjRule(code, ar);
								return rule ? <RuleBlock key={code} rule={rule} tx={tx} fmt={fmt} count={counts ? counts[code] || 0 : null} /> : null;
							})}
						</details>
					))}
				</div>
			</section>
		</div>
	);
}

/** Popover body for a tapped coloured letter: every rule in that word. */
export function TajweedCardBody({ ar, fmt, codes, focus, onFocus, onGuide }) {
	const tx = ar ? TJ_TEXT.ar : TJ_TEXT.en;
	const rules = codes.map(c => tjRule(c, ar)).filter(Boolean);
	const group = rules[0]?.group;
	return (
		<div className="mr-tjcard">
			{rules.length > 1 ? <p className="mr-pop-label">{tx.wordRules}</p> : null}
			{rules.map(rule => (
				<RuleBlock key={rule.code} rule={rule} tx={tx} fmt={fmt} />
			))}
			<div className="mr-tjcard-acts">
				{group ? (
					<button type="button" className={focus === group ? 'mr-tjfocus is-on' : 'mr-tjfocus'} onClick={() => onFocus(focus === group ? '' : group)}>
						<Focus size={15} strokeWidth={2.3} />
						{focus === group ? tx.focusOff : tx.focusOn}
					</button>
				) : null}
				<button type="button" className="mr-tjfocus" onClick={() => onGuide(group)}>
					<BookOpenText size={15} strokeWidth={2.3} />
					{tx.guide}
				</button>
			</div>
		</div>
	);
}
