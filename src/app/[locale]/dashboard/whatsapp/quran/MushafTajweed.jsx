'use client';

/**
 * Learn tajweed while memorising: the mushaf's letters take the colour of their rule.
 * - TajweedBar: the rule families on this page with how many words carry each. Pick one or
 *   several to colour only those (work on نون + ميم today, the madds tomorrow…).
 * - TajweedCard: tap a coloured word → each rule in it, and what it does in this exact word.
 * - TajweedLessons: a lesson per family inside the mushaf: what, why, how, and examples taken
 *   from the page you are on (tap one to see it on the page).
 * Rule texts come from ../../quran-revision/tajweed.js (shared with the revision page).
 */

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, Check, Eye, EyeOff, Focus, X } from 'lucide-react';
import { TAJWEED_GROUPS, TAJWEED_RULES } from '../../quran-revision/tajweed';
import { codesInWord, explainHere, joinRuns } from './tajweed-explain';

/** Families in the order a learner meets them. */
export const TJ_GROUPS = [
	{ id: 'noon', codes: ['f', 'a', 'u', 'i'], ar: 'النون الساكنة والتنوين', arShort: 'النون والتنوين', en: 'Nūn sākinah & tanwīn', enShort: 'Nūn & tanwīn' },
	{ id: 'meem', codes: ['c', 'w'], ar: 'الميم الساكنة', arShort: 'الميم', en: 'Silent mīm', enShort: 'Mīm' },
	{ id: 'madd', codes: ['n', 'p', 'o', 'm'], ar: 'المدود', arShort: 'المدود', en: 'Madd (elongation)', enShort: 'Madd' },
	{ id: 'ghunnah', codes: ['g'], ar: 'الغنة', arShort: 'الغنة', en: 'Ghunnah', enShort: 'Ghunnah' },
	{ id: 'qalqalah', codes: ['q'], ar: 'القلقلة', arShort: 'القلقلة', en: 'Qalqalah', enShort: 'Qalqalah' },
	{ id: 'silent', codes: ['h', 'l', 's'], ar: 'حروف لا تُنطق', arShort: 'لا يُنطق', en: 'Written, not read', enShort: 'Silent' },
	{ id: 'other', codes: ['d', 'b'], ar: 'إدغام المتجانسين والمتقاربين', arShort: 'إدغام خاص', en: 'Special assimilation', enShort: 'Assimilation' },
].map(g => {
	const shared = TAJWEED_GROUPS.find(x => x.id === g.id);
	return { ...g, blurbAr: shared?.blurbAr || '', blurbEn: shared?.blurbEn || '' };
});

export const TJ_GROUP_OF = Object.fromEntries(TJ_GROUPS.flatMap(g => g.codes.map(c => [c, g.id])));
const GROUP = Object.fromEntries(TJ_GROUPS.map(g => [g.id, g]));
const groupColors = g => [...new Set(g.codes.map(c => TAJWEED_RULES[c]?.color))];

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
		lessons: 'دروس التجويد',
		lessonsIntro: 'كل لون في المصحف حكم. اختار عائلة تتعلمها، وشوف أمثلتها من نفس الصفحة اللي بتحفظ منها.',
		allColors: 'كل الألوان',
		meaning: 'يعني إيه',
		why: 'بيحصل إمتى',
		tip: 'إزاي تقرأه',
		example: 'مثال',
		here: 'هنا في الكلمة دي',
		onPage: n => `${n} في الصفحة`,
		notOnPage: 'مش في الصفحة دي',
		fromPage: 'من الصفحة دي — اضغط تشوفها',
		noneOnPage: 'مفيش مثال في الصفحة دي. قلّب صفحة أو اتنين وهتلاقي.',
		focusOne: 'ركّز عليها',
		focusAll: 'لوّن الكل',
		lesson: 'الدرس',
		showOnPage: 'اعرضها في الصفحة',
		shownOnPage: 'ظاهرة في الصفحة',
		picked: n => `بتلوّن ${n} بس`,
		close: 'إغلاق',
		loading: 'بنجهّز ألوان الصفحة…',
		failed: 'ألوان الصفحة دي محتاجة إنترنت أول مرة.',
		retry: 'حاول تاني',
		wordRules: 'أحكام الكلمة',
	},
	en: {
		toggle: 'Tajweed colours',
		all: 'All',
		lessons: 'Tajweed lessons',
		lessonsIntro: 'Each colour on the page is a rule. Pick a family to learn, and see its examples on the very page you are memorising.',
		allColors: 'All colours',
		meaning: 'What it is',
		why: 'When it happens',
		tip: 'How to read it',
		example: 'Example',
		here: 'Here, in this word',
		onPage: n => `${n} on this page`,
		notOnPage: 'Not on this page',
		fromPage: 'On this page — tap to see it',
		noneOnPage: 'No example on this page. Turn a page or two and you will find one.',
		focusOne: 'Focus on it',
		focusAll: 'Colour all',
		lesson: 'Lesson',
		showOnPage: 'Show on the page',
		shownOnPage: 'Shown on the page',
		picked: n => `Colouring ${n} only`,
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

/** "noon,meem" → Set, '' → null (every family). */
const familySet = focus => {
	const list = String(focus || '').split(',').filter(Boolean);
	return list.length ? new Set(list) : null;
};

/**
 * The runs of one word, coloured. `focus`: the families to colour ("noon,meem"; '' = all);
 * `only`: one rule code to colour (lesson examples). Joiners keep the letters connected in Safari.
 */
export function TajweedWord({ runs, focus = '', only = '' }) {
	const fam = familySet(focus);
	return joinRuns(runs).map((run, i) => {
		if (!run.r) return <Fragment key={i}>{run.t}</Fragment>;
		const group = TJ_GROUP_OF[run.r];
		const dim = only ? run.r !== only : fam ? !fam.has(group) : false;
		return (
			<span key={i} className={dim ? 'mr-tj is-dim' : 'mr-tj'} data-r={run.r} data-g={group} style={dim ? undefined : { '--tj': TAJWEED_RULES[run.r]?.color }}>
				{run.t}
			</span>
		);
	});
}

function Dots({ group }) {
	return (
		<span className="mr-tjdots" aria-hidden="true">
			{groupColors(group).map(c => (
				<i key={c} style={{ background: c }} />
			))}
		</span>
	);
}

export function TajweedBar({ ar, fmt, state, families, onFamilies, onLessons, onRetry, chrome }) {
	const tx = ar ? TJ_TEXT.ar : TJ_TEXT.en;
	const counts = groupCounts(state?.counts);
	const picked = new Set(families);
	const shown = TJ_GROUPS.filter(g => counts[g.id] || picked.has(g.id));
	const tab = chrome ? 0 : -1;
	const scroller = useRef(null);
	// a family picked elsewhere (word card, lesson) scrolls into view inside the bar only
	useEffect(() => {
		const box = scroller.current;
		const chip = box?.querySelector('.mr-tjchip.is-on:not(.is-all)');
		if (!chip) return;
		const b = box.getBoundingClientRect();
		const r = chip.getBoundingClientRect();
		if (r.left < b.left || r.right > b.right) box.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
	}, [families, state]);
	const toggle = id => onFamilies(picked.has(id) ? families.filter(x => x !== id) : [...families, id]);
	return (
		<div className="mr-tjbar" role="toolbar" aria-label={tx.toggle}>
			<button type="button" className="mr-tjbar-guide" onClick={() => onLessons(null)} aria-label={tx.lessons} title={tx.lessons} tabIndex={tab}>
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
						<button type="button" className={families.length ? 'mr-tjchip is-all' : 'mr-tjchip is-all is-on'} onClick={() => onFamilies([])} aria-pressed={!families.length} tabIndex={tab}>
							{tx.all}
						</button>
						{shown.map(g => (
							<button key={g.id} type="button" className={picked.has(g.id) ? 'mr-tjchip is-on' : 'mr-tjchip'} onClick={() => toggle(g.id)} aria-pressed={picked.has(g.id)} tabIndex={tab}>
								{picked.has(g.id) ? <Check size={13} strokeWidth={3} className="mr-tjchip-check" aria-hidden="true" /> : <Dots group={g} />}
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

function RuleBlock({ rule, tx, count, fmt, compact = false }) {
	return (
		<article className={compact ? 'mr-tjrule is-compact' : 'mr-tjrule'} style={{ '--tj': rule.color }}>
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
				{compact ? null : (
					<div>
						<dt>{tx.why}</dt>
						<dd>{rule.why}</dd>
					</div>
				)}
				<div className="is-tip">
					<dt>{tx.tip}</dt>
					<dd>{rule.tip}</dd>
				</div>
			</dl>
			{rule.example && !compact ? (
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

/** Close on Escape. */
function useEscape(onClose) {
	useEffect(() => {
		const onKey = e => e.key === 'Escape' && onClose();
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [onClose]);
}

/**
 * Bottom card for a tapped coloured word: the word itself, then each rule in it with what it does
 * right here ("نون ساكنة وبعدها «ف» ← إخفاء"), what it is and how to read it.
 * ctx: { runs, prev, next, nextText } (see explainHere).
 */
export function TajweedCard({ ar, ctx, families, onFamilies, onLesson, onClose }) {
	const tx = ar ? TJ_TEXT.ar : TJ_TEXT.en;
	useEscape(onClose);
	const codes = codesInWord(ctx.runs).filter(c => {
		const fam = families.length ? new Set(families) : null;
		return !fam || fam.has(TJ_GROUP_OF[c]);
	});
	const groups = [...new Set(codes.map(c => TJ_GROUP_OF[c]))];
	const one = groups.length === 1 ? GROUP[groups[0]] : null;
	const focusedOnIt = one && families.length === 1 && families[0] === one.id;
	return (
		<div className="mr-tjcard-wrap" dir={ar ? 'rtl' : 'ltr'}>
			<button type="button" className="mr-tjcard-scrim" aria-label={tx.close} onClick={onClose} />
			<section className="mr-tjcard" role="dialog" aria-label={tx.wordRules}>
				<header className="mr-tjcard-head">
					<p className="mr-tjcard-word wa-quran-face" lang="ar" dir="rtl">
						<TajweedWord runs={ctx.runs} focus={families.join(',')} />
					</p>
					<button type="button" className="mr-tjcard-x" onClick={onClose} aria-label={tx.close}>
						<X size={18} />
					</button>
				</header>
				<div className="mr-tjcard-body">
					{codes.map(code => {
						const rule = tjRule(code, ar);
						if (!rule) return null;
						return (
							<article key={code} className="mr-tjcard-rule" style={{ '--tj': rule.color }}>
								<header>
									<i className="mr-tjsw" aria-hidden="true" />
									<b>{rule.name}</b>
									<small>{ar ? GROUP[rule.group]?.arShort : GROUP[rule.group]?.enShort}</small>
								</header>
								<p className="mr-tjcard-here">
									<span>{tx.here}</span>
									{explainHere(code, ctx, ar)}
								</p>
								<p className="mr-tjcard-meaning">{rule.meaning}</p>
								<p className="mr-tjcard-tip">{rule.tip}</p>
							</article>
						);
					})}
				</div>
				<footer className="mr-tjcard-acts">
					{one ? (
						<button type="button" className={focusedOnIt ? 'mr-tjbtn is-on' : 'mr-tjbtn'} onClick={() => onFamilies(focusedOnIt ? [] : [one.id])}>
							<Focus size={16} strokeWidth={2.3} />
							<span>{focusedOnIt ? tx.focusAll : tx.focusOne}</span>
						</button>
					) : null}
					<button type="button" className="mr-tjbtn" onClick={() => onLesson(groups[0] || null)}>
						<BookOpenText size={16} strokeWidth={2.3} />
						<span>{tx.lesson}</span>
					</button>
				</footer>
			</section>
		</div>
	);
}

/**
 * Lessons sheet. Tabs: every colour at a glance, then one lesson per family with its rules and
 * examples from the page on screen. `words`: the page's coloured words ({ 's:a:p': runs }).
 */
export function TajweedLessons({ ar, fmt, counts, words, families, onFamilies, onExample, onClose, openGroup }) {
	const tx = ar ? TJ_TEXT.ar : TJ_TEXT.en;
	useEscape(onClose);
	const per = groupCounts(counts);
	const [tab, setTab] = useState(openGroup || 'all');
	const bodyRef = useRef(null);
	useEffect(() => {
		bodyRef.current?.scrollTo?.({ top: 0 });
	}, [tab]);
	// examples per rule: the page's words that carry it, in page order
	const examples = useMemo(() => {
		const out = {};
		Object.entries(words || {}).forEach(([key, runs]) => {
			codesInWord(runs).forEach(c => {
				(out[c] = out[c] || []).push({ key, runs });
			});
		});
		const order = k => k.split(':').map(Number).reduce((n, x) => n * 1000 + x, 0);
		Object.values(out).forEach(list => list.sort((a, b) => order(a.key) - order(b.key)));
		return out;
	}, [words]);
	const picked = new Set(families);
	const group = tab === 'all' ? null : GROUP[tab];
	return (
		<div className="mr-sheet-wrap" dir={ar ? 'rtl' : 'ltr'}>
			<button type="button" className="mr-sheet-scrim" aria-label={tx.close} onClick={onClose} />
			<section className="mr-sheet mr-tjsheet" role="dialog" aria-modal="true" aria-label={tx.lessons}>
				<header className="mr-sheet-head">
					<span className="mr-grabber" aria-hidden="true" />
					<h2 className="mr-sheet-title">{tx.lessons}</h2>
					<button type="button" className="mr-ic" onClick={onClose} aria-label={tx.close}>
						<X size={20} />
					</button>
				</header>
				<nav className="mr-tjtabs" role="tablist">
					<button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'mr-tjtab is-on' : 'mr-tjtab'} onClick={() => setTab('all')}>
						{tx.allColors}
					</button>
					{TJ_GROUPS.map(g => (
						<button key={g.id} type="button" role="tab" aria-selected={tab === g.id} className={tab === g.id ? 'mr-tjtab is-on' : 'mr-tjtab'} onClick={() => setTab(g.id)}>
							<Dots group={g} />
							{ar ? g.arShort : g.enShort}
							{per[g.id] ? <b>{fmt(per[g.id])}</b> : null}
						</button>
					))}
				</nav>
				<div className="mr-tjsheet-body" ref={bodyRef}>
					{!group ? (
						<>
							<p className="mr-tjsheet-intro">{tx.lessonsIntro}</p>
							{TJ_GROUPS.map(g => (
								<section key={g.id} className="mr-tjlegend">
									<button type="button" className="mr-tjlegend-head" onClick={() => setTab(g.id)}>
										<b>{ar ? g.ar : g.en}</b>
										<small>{per[g.id] ? tx.onPage(fmt(per[g.id])) : tx.notOnPage}</small>
									</button>
									<ul>
										{g.codes.map(code => {
											const rule = tjRule(code, ar);
											return rule ? (
												<li key={code} style={{ '--tj': rule.color }}>
													<i className="mr-tjsw" aria-hidden="true" />
													<span>{rule.name}</span>
													{counts?.[code] ? <b>{fmt(counts[code])}</b> : null}
												</li>
											) : null;
										})}
									</ul>
								</section>
							))}
						</>
					) : (
						<>
							<div className="mr-tjlesson-head">
								<div>
									<h3>{ar ? group.ar : group.en}</h3>
									{(ar ? group.blurbAr : group.blurbEn) ? <p>{ar ? group.blurbAr : group.blurbEn}</p> : null}
								</div>
								{!families.length ? (
									<button type="button" className="mr-tjbtn is-soft" onClick={() => onFamilies([group.id])}>
										<Focus size={16} strokeWidth={2.3} />
										<span>{tx.focusOne}</span>
									</button>
								) : (
									<button
										type="button"
										className={picked.has(group.id) ? 'mr-tjbtn is-soft is-on' : 'mr-tjbtn is-soft'}
										onClick={() => onFamilies(picked.has(group.id) ? families.filter(x => x !== group.id) : [...families, group.id])}
										aria-pressed={picked.has(group.id)}
									>
										{picked.has(group.id) ? <Eye size={16} strokeWidth={2.3} /> : <EyeOff size={16} strokeWidth={2.3} />}
										<span>{picked.has(group.id) ? tx.shownOnPage : tx.showOnPage}</span>
									</button>
								)}
							</div>
							{group.codes.map(code => {
								const rule = tjRule(code, ar);
								if (!rule) return null;
								const list = examples[code] || [];
								return (
									<div key={code} className="mr-tjlesson-rule">
										<RuleBlock rule={rule} tx={tx} fmt={fmt} count={counts ? counts[code] || 0 : null} />
										<p className="mr-tjex-head">{list.length ? tx.fromPage : tx.noneOnPage}</p>
										{list.length ? (
											<div className="mr-tjex-list">
												{list.slice(0, 10).map(x => (
													<button key={x.key} type="button" className="mr-tjex-word wa-quran-face" lang="ar" dir="rtl" onClick={() => onExample(x.key)}>
														<TajweedWord runs={x.runs} only={code} />
													</button>
												))}
											</div>
										) : null}
									</div>
								);
							})}
						</>
					)}
				</div>
			</section>
		</div>
	);
}
