'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Save, Search, Trash2 } from 'lucide-react';
import { currencyName, fromMinor, money, num, toMinor, useAct, useMkt } from '../_lib/api';
import { L } from '../_lib/i18n';
import { Area, Btn, Choices, Empty, Field, fwd, Input, JobSteps, Load, Note, Out, Panel, Pick, Tag, Term } from '../_components/ui';

export const countries = () => [['EG', L('مصر', 'Egypt')], ['SA', L('السعودية', 'Saudi Arabia')], ['AE', L('الإمارات', 'UAE')], ['KW', L('الكويت', 'Kuwait')], ['QA', L('قطر', 'Qatar')], ['BH', L('البحرين', 'Bahrain')], ['OM', L('عمان', 'Oman')], ['JO', L('الأردن', 'Jordan')], ['MA', L('المغرب', 'Morocco')], ['DZ', L('الجزائر', 'Algeria')], ['TN', L('تونس', 'Tunisia')], ['LY', L('ليبيا', 'Libya')], ['IQ', L('العراق', 'Iraq')]];

/** One question per screen. Each has an example and a way out for "I don't know". */
const questions = () => [
	{ key: 'product', q: L('اسم المنتج أو الخدمة؟', 'Product or service name?'), example: L('اشتراك وجبات بيتي', 'Home-cooked meal subscription'), help: L('اكتبه زي ما بتقوله لحد من صحابك. لو عندك أكتر من منتج، ابدأ بأكتر واحد بيتباع.', 'Write it the way you would tell a friend. If you have several products, start with the best seller.'), type: 'text' },
	{ key: 'what', q: L('بيعمل إيه للعميل في جملة؟', 'What does it do for the customer, in one sentence?'), example: L('أكل بيتي جاهز بيوصل كل يوم للشغل', 'Ready home-cooked food delivered to the office every day'), help: L('كمّل الجملة: "بيساعد ... إنه ... من غير ما ...".', 'Finish the sentence: "It helps ... to ... without ...".'), type: 'area' },
	{ key: 'buyer', q: L('مين بيشتريه؟', 'Who buys it?'), example: L('موظفين في القاهرة ما بيلحقوش يطبخوا', 'Office workers in Cairo with no time to cook'), help: L('افتكر آخر 3 ناس اشتروا. إيه المشترك بينهم؟ لو لسه ما بعتش، مين أول 3 ناس هتكلمهم؟', 'Think of the last 3 people who bought. What do they have in common? If you have not sold yet, who are the first 3 people you would talk to?'), type: 'area' },
	{ key: 'country', q: L('بتبيع فين؟', 'Where do you sell?'), example: L('مصر: القاهرة والجيزة', 'Egypt: Cairo and Giza'), help: L('اكتب الأماكن اللي تقدر توصل لها فعلاً دلوقتي.', 'Write the places you can actually deliver to now.'), type: 'place' },
	{ key: 'price', q: L('السعر والتكلفة؟', 'Price and cost?'), help: L('التكلفة = كل اللي بتدفعه عشان تسلم بيعة واحدة: المنتج والتغليف والتوصيل والعمولة. لو مش متأكد، اكتب رقم أعلى شوية.', 'Cost = everything you pay to deliver one sale: product, packaging, delivery and commission. If unsure, write a slightly higher number.'), type: 'price' },
	{ key: 'monthlyBudgetMinor', q: L('ميزانية الإعلانات في الشهر؟', 'Monthly ad budget?'), example: '9000', help: L('المبلغ اللي لو راح كله مش هيأثر عليك. لو مفيش، اكتب 0 ونبدأ بمحتوى مجاني.', 'The amount you could lose without it hurting you. If there is none, write 0 and we start with free content.'), type: 'money' },
	{ key: 'saleHappensOn', q: L('البيع بيتم فين؟', 'Where does the sale happen?'), help: L('المكان اللي العميل بيقولك فيه "تمام، عايزه".', 'The place where the customer tells you "OK, I want it".'), type: 'choice', options: [['chat', L('واتساب أو رسايل', 'WhatsApp or messages')], ['site', L('موقع', 'Website')], ['call', L('مكالمة', 'Phone call')], ['meeting', L('مقابلة', 'Meeting')]] },
	{ key: 'assets', q: L('عندك إيه دلوقتي؟', 'What do you have now?'), help: L('مش لازم يكون عندك حاجة. ده بس عشان نعرف نبدأ منين.', 'You do not need anything yet. This just tells us where to start.'), type: 'multi', options: [['facebook', L('صفحة فيسبوك', 'Facebook Page')], ['instagram', L('إنستجرام بيزنس', 'Instagram business')], ['site', L('موقع', 'Website')], ['ads', L('حساب إعلانات', 'Ad account')], ['none', L('ولا حاجة', 'Nothing yet')]] },
	{ key: 'proof', q: L('معاك إيه يثبت كلامك؟ (اختياري)', 'What proves your claims? (optional)'), example: L('شهادة صحية، أو 40 طلب الشهر اللي فات', 'A health certificate, or 40 orders last month'), help: L('حقيقي بس. لو مفيش سيبها فاضية، ومش هنخترع حاجة.', 'Real things only. If there is none, leave it empty; we will not invent anything.'), type: 'area', optional: true },
	{ key: 'tone', q: L('نكتب المحتوى بإيه؟', 'Which Arabic should the content use?'), help: L('المصري أقرب للناس في مصر. الفصحى أحسن لو بتبيع في أكتر من بلد.', 'Egyptian is closer to people in Egypt. Modern Standard Arabic is better if you sell in several countries.'), type: 'choice', options: [['egyptian', L('مصري بسيط', 'Simple Egyptian')], ['fusha', L('فصحى سهلة', 'Simple standard Arabic')]] },
];

function answered(b, q) {
	if (q.type === 'price') return b.priceMinor !== null && b.costMinor !== null;
	if (q.type === 'multi') return b[q.key].length > 0;
	return b[q.key] !== null && String(b[q.key]).trim() !== '';
}

export function MoneyBox({ id, value, onChange, currency, ...props }) {
	const [text, setText] = useState(fromMinor(value));
	const bad = text.trim() !== '' && toMinor(text) === null;
	return (
		<div>
			<div className="flex items-center gap-2">
				<Input id={id} inputMode="decimal" value={text} aria-invalid={bad} className="max-w-48 tabular-nums" {...props} onChange={e => { setText(e.target.value); const v = toMinor(e.target.value); if (v !== null || !e.target.value.trim()) onChange(v); }} />
				<span className="text-sm text-muted-foreground">{currencyName(currency)}</span>
			</div>
			{bad && <p className="mt-1 text-sm text-red-700 dark:text-red-300">{L('اكتب رقم بس، زي 1200', 'Numbers only, like 1200')}</p>}
		</div>
	);
}

function Questions({ o }) {
	const act = useAct();
	const c = o.settings.currency;
	const QUESTIONS = questions();
	const COUNTRIES = countries();
	const [brief, setBrief] = useState(o.project.brief);
	const [at, setAt] = useState(() => Math.max(0, QUESTIONS.findIndex(q => !q.optional && !answered(o.project.brief, q))));
	const [stuck, setStuck] = useState(false);
	const [saved, setSaved] = useState('saved');
	const timer = useRef(null);
	const waiting = useRef(null);
	const q = QUESTIONS[at];
	const eg = x => L(`مثلاً: ${x}`, `For example: ${x}`);

	const flush = () => {
		clearTimeout(timer.current);
		const body = waiting.current;
		if (!body) return;
		waiting.current = null;
		setSaved('saving');
		act.mutate({ method: 'put', path: 'project', body: { brief: body } }, { onSuccess: () => setSaved('saved'), onError: () => { setSaved('error'); waiting.current = { ...body, ...waiting.current }; } });
	};
	const flushRef = useRef(flush);
	flushRef.current = flush;
	useEffect(() => () => flushRef.current(), []);
	const set = patch => {
		setBrief(b => ({ ...b, ...patch }));
		waiting.current = { ...waiting.current, ...patch };
		setSaved('saving');
		clearTimeout(timer.current);
		timer.current = setTimeout(() => flushRef.current(), 900);
	};
	const move = n => { flush(); setStuck(false); setAt(n); };

	return (
		<Panel
			title={L(`سؤال ${at + 1} من ${QUESTIONS.length}`, `Question ${at + 1} of ${QUESTIONS.length}`)}
			actions={<span role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">{saved === 'saving' ? <><Loader2 className="size-3.5 animate-spin" />{L('بيتحفظ', 'Saving')}</> : saved === 'error' ? <button type="button" className="text-red-700 underline dark:text-red-300" onClick={flush}>{L('ما اتحفظش، جرّب تاني', 'Not saved, try again')}</button> : <><Check className="size-3.5" />{L('محفوظ', 'Saved')}</>}</span>}
		>
			<div className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-[var(--color-primary-600)] transition-all" style={{ width: `${((at + 1) / QUESTIONS.length) * 100}%` }} /></div>
			<div key={q.key} className="min-h-52 space-y-3">
				<h3 className="text-xl font-semibold" id="mkt-q">{q.q}</h3>
				{q.type === 'text' && <Input aria-labelledby="mkt-q" maxLength={200} value={brief[q.key]} onChange={e => set({ [q.key]: e.target.value })} placeholder={eg(q.example)} />}
				{q.type === 'area' && <Area aria-labelledby="mkt-q" maxLength={1500} value={brief[q.key]} onChange={e => set({ [q.key]: e.target.value })} placeholder={eg(q.example)} />}
				{q.type === 'place' && (
					<div className="space-y-3">
						<Choices multi label={L('البلاد', 'Countries')} options={COUNTRIES} value={brief.countryCodes} onChange={v => set({ countryCodes: v, country: brief.country || COUNTRIES.filter(x => v.includes(x[0])).map(x => x[1]).join(L('، ', ', ')) })} />
						<Field label={L('المدن أو المناطق', 'Cities or areas')}>{id => <Input id={id} maxLength={200} value={brief.country} onChange={e => set({ country: e.target.value })} placeholder={eg(q.example)} />}</Field>
					</div>
				)}
				{q.type === 'price' && (
					<div className="grid gap-4 sm:grid-cols-2">
						<Field label={L('سعر البيع', 'Selling price')}>{id => <MoneyBox id={id} currency={c} value={brief.priceMinor} onChange={v => set({ priceMinor: v })} />}</Field>
						<Field label={L('تكلفة البيعة الواحدة', 'Cost of one sale')} what={L('كل اللي بتدفعه عشان تسلم البيعة.', 'Everything you pay to deliver the sale.')} why={L('عشان نحسب المكسب الحقيقي.', 'So we can work out the real profit.')} where={L('من فواتيرك: المنتج والتغليف والتوصيل والعمولة.', 'From your bills: product, packaging, delivery and commission.')}>{id => <MoneyBox id={id} currency={c} value={brief.costMinor} onChange={v => set({ costMinor: v })} />}</Field>
					</div>
				)}
				{q.type === 'money' && <MoneyBox aria-labelledby="mkt-q" currency={c} value={brief[q.key]} onChange={v => set({ [q.key]: v })} placeholder={q.example} />}
				{q.type === 'choice' && <Choices label={q.q} options={q.options} value={brief[q.key]} onChange={v => set({ [q.key]: v })} />}
				{q.type === 'multi' && <Choices multi label={q.q} options={q.options} value={brief[q.key]} onChange={v => set({ [q.key]: v.includes('none') && !brief[q.key].includes('none') ? ['none'] : v.filter(x => x !== 'none') })} />}
				{q.key === 'saleHappensOn' && brief.saleHappensOn === 'site' && <Field label={L('لينك صفحة البيع', 'Sales page link')} hint={L('لازم يبدأ بـ https://', 'Must start with https://')}>{id => <Input id={id} dir="ltr" type="url" value={brief.saleLink} onChange={e => /^(https?:\/\/\S+\.\S+)?$/.test(e.target.value) ? set({ saleLink: e.target.value }) : setBrief(b => ({ ...b, saleLink: e.target.value }))} placeholder="https://" />}</Field>}
				{stuck ? <Note>{q.help}</Note> : <Btn small kind="quiet" onClick={() => setStuck(true)}>{L('مش عارف، ساعدني', 'Not sure, help me')}</Btn>}
			</div>
			<div className="mt-4 flex items-center justify-between gap-2 border-t pt-4">
				<Btn disabled={at === 0} onClick={() => move(at - 1)}><ArrowLeft className={`size-4 ${fwd}`} aria-hidden />{L('السابق', 'Back')}</Btn>
				<div className="hidden justify-center sm:flex" aria-label={L('كل الأسئلة', 'All questions')}>
					{QUESTIONS.map((x, i) => <button key={x.key} type="button" aria-label={L(`سؤال ${i + 1}: ${x.q}${answered(brief, x) ? '، متجاوب' : ''}`, `Question ${i + 1}: ${x.q}${answered(brief, x) ? ', answered' : ''}`)} aria-current={i === at} onClick={() => move(i)} className="grid h-8 w-5 place-items-center"><span className={`block h-2 rounded-full transition-all ${i === at ? 'w-4 bg-[var(--color-primary-600)]' : answered(brief, x) ? 'w-2 bg-emerald-600' : 'w-2 bg-border'}`} /></button>)}
				</div>
				<Btn kind="main" disabled={at === QUESTIONS.length - 1} onClick={() => move(at + 1)}>{L('التالي', 'Next')}<ArrowRight className={`size-4 ${fwd}`} aria-hidden /></Btn>
			</div>
		</Panel>
	);
}

function Calculator({ o, go }) {
	const { economics: e, capacity, brief } = o.project;
	const c = o.settings.currency;
	if (!e) return <Panel title={L('حاسبة المكسب', 'Profit calculator')}><Empty title={L('محتاجين السعر والتكلفة', 'We need the price and cost')} text={L('أول ما تكتبهم هنحسبلك المكسب وأقصى مبلغ تدفعه في إعلانات عشان تجيب بيعة.', 'Once you enter them we will work out your profit and the most you can pay in ads for one sale.')} /></Panel>;
	const row = (label, value, strong) => <div className="flex items-baseline justify-between gap-3 py-2"><dt className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</dt><dd className={`tabular-nums ${strong ? 'text-lg font-semibold' : ''}`}>{value}</dd></div>;
	return (
		<Panel title={L('حاسبة المكسب', 'Profit calculator')}>
			<dl className="divide-y">
				{row(L('السعر', 'Price'), money(brief.priceMinor, c))}
				{row(L('ناقص التكلفة', 'Minus cost'), money(brief.costMinor, c))}
				{row(L('المكسب من البيعة', 'Profit per sale'), money(e.profitMinor, c), true)}
				{row(<Term k="maxCpa">{L('أقصى تكلفة إعلان للبيعة', 'Most an ad may cost per sale')}</Term>, money(e.maxCpaMinor, c), true)}
			</dl>
			{e.profitMinor <= 0 ? (
				<Note tone="danger" className="mt-3">{L('السعر أقل من التكلفة أو قدها. أي إعلان دلوقتي هيزود الخسارة. زوّد السعر أو قلل التكلفة الأول.', 'The price is at or below the cost. Any ad now adds to the loss. Raise the price or lower the cost first.')}</Note>
			) : (
				<p className="mt-3 text-sm leading-6 text-muted-foreground">{L(`محسوبة على ${o.settings.cpaSharePct}% من المكسب.`, `Based on ${o.settings.cpaSharePct}% of the profit.`)} <button type="button" className="underline underline-offset-4" onClick={() => go('connect')}>{L('غيّر النسبة', 'Change the share')}</button></p>
			)}
			{capacity?.tooSmall && brief.monthlyBudgetMinor > 0 && (
				<Note tone="warn" className="mt-3">
					<strong className="block">{L('الميزانية قليلة على هدف المبيعات.', 'The budget is small for a sales goal.')}</strong>
					{L(`تقدير: هتجيب حوالي ${num(capacity.expectedResultsPerWeek)} بيعة في الأسبوع لو البيعة بأقصى تكلفة عندك، والمجموعة الإعلانية محتاجة حوالي ${o.settings.eventsPerAdSetWeek}. ابدأ بمجموعة واحدة، أو بهدف أقرب زي "بدء محادثة" (وده مش بيعة)، أو بمحتوى مجاني.`, `Estimate: about ${num(capacity.expectedResultsPerWeek)} sales a week if each sale costs your maximum, while an ad set needs about ${o.settings.eventsPerAdSetWeek}. Start with one ad set, or a closer goal such as "start a chat" (which is not a sale), or free content.`)}
				</Note>
			)}
			{capacity && !capacity.tooSmall && <Note className="mt-3">{L('ميزانيتك تكفي', 'Your budget covers')} {capacity.maxAdSets} <Term k="adset">{L('مجموعة إعلانية', 'ad sets')}</Term> {L('بالكتير.', 'at most.')}</Note>}
		</Panel>
	);
}

const kinds = () => [['competitor', L('المنافسين', 'Competitors')], ['pain', L('مشاكل العملاء', 'Customer problems')], ['objection', L('الاعتراضات', 'Objections')], ['note', L('ملاحظات', 'Notes')]];
function Research({ o, job }) {
	const q = useMkt('research');
	const act = useAct();
	const KINDS = kinds();
	const [form, setForm] = useState(null);
	const running = job('research')?.status === 'running';
	// Searching the web is done by the assistant, so the button only shows when it is connected.
	const canSearch = !o.project.isDemo && o.aiConfigured;
	return (
		<Panel
			title={L('البحث', 'Research')}
			hint={L('منافسين، ومشاكل الناس بكلامهم، وليه بيترددوا. اكتب اللي تعرفه، وكل نتيجة من النت بتيجي بمصدرها.', 'Competitors, problems in people\'s own words, and why they hesitate. Write what you know; every web result comes with its source.')}
			actions={<><Btn small icon={Plus} onClick={() => setForm({ kind: 'pain', title: '', body: '', source_url: '' })}>{L('ضيف معلومة', 'Add a note')}</Btn>{canSearch && <Btn small kind="main" icon={Search} busy={running || (act.isPending && act.variables?.path === 'research/run')} onClick={() => act.mutate({ path: 'research/run' })}>{L('ابحث في النت', 'Search the web')}</Btn>}</>}
		>
			<JobSteps job={job('research')} />
			{form && (
				<form className="mb-4 space-y-3 rounded-xl border p-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'research', body: form, success: L('اتضافت', 'Added') }, { onSuccess: () => setForm(null) }); }}>
					<Field label={L('النوع', 'Type')}>{id => <Pick id={id} options={KINDS} value={form.kind} onChange={v => setForm({ ...form, kind: v })} />}</Field>
					<Field label={L('العنوان', 'Title')} required>{id => <Input id={id} value={form.title} maxLength={300} onChange={e => setForm({ ...form, title: e.target.value })} />}</Field>
					<Field label={L('التفاصيل', 'Details')}>{id => <Area id={id} value={form.body} maxLength={4000} onChange={e => setForm({ ...form, body: e.target.value })} />}</Field>
					<Field label={L('لينك المصدر (اختياري)', 'Source link (optional)')}>{id => <Input id={id} dir="ltr" type="url" value={form.source_url} onChange={e => setForm({ ...form, source_url: e.target.value })} />}</Field>
					<div className="flex justify-end gap-2"><Btn onClick={() => setForm(null)}>{L('إلغاء', 'Cancel')}</Btn><Btn type="submit" kind="main" busy={act.isPending} disabled={!form.title.trim()}>{L('ضيف', 'Add')}</Btn></div>
				</form>
			)}
			<Load q={q}>
				{items => (items.some(i => KINDS.some(k => k[0] === i.kind)) ? (
					<div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
						{KINDS.map(([kind, label]) => {
							const list = items.filter(i => i.kind === kind);
							return list.length > 0 && (
								<div key={kind}>
									<h3 className="mb-2 text-sm font-semibold">{label} ({list.length})</h3>
									<ul className="divide-y">
										{list.map(i => (
											<li key={i.id} className="flex items-start gap-2 py-3">
												<div className="min-w-0 flex-1 text-sm leading-6">
													<p className="font-medium">{i.title}</p>
													{i.body && <p className="whitespace-pre-line text-muted-foreground">{i.body}</p>}
													{i.source_url ? <Out href={i.source_url} className="mt-1 max-w-full"><span className="truncate" dir="ltr">{i.source_url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50)}</span></Out> : <Tag>{i.source_type === 'demo' ? L('تجريبي', 'Practice') : i.source_type === 'ai' ? L('تحليل المساعد', 'Assistant analysis') : L('كتبتها بنفسك', 'Written by you')}</Tag>}
												</div>
												<button type="button" aria-label={L(`امسح ${i.title}`, `Delete ${i.title}`)} onClick={() => act.mutate({ method: 'delete', path: `research/${i.id}`, success: L('اتمسحت', 'Deleted') })} className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"><Trash2 className="size-4" /></button>
											</li>
										))}
									</ul>
								</div>
							);
						})}
					</div>
				) : <Empty title={L('لسه مفيش بحث', 'No research yet')} text={L('ضيف منافس واحد ومشكلة سمعتها من عميل.', 'Add one competitor and one problem you heard from a customer.')} />)}
			</Load>
		</Panel>
	);
}

/** Opening Meta's ad library always works. Analysing an ad needs the assistant; without it the ad is kept as a note. */
function AdLibrary({ o }) {
	const act = useAct();
	const [term, setTerm] = useState(o.project.brief.product || '');
	const [text, setText] = useState('');
	const [result, setResult] = useState(null);
	const analyse = o.project.isDemo || o.aiConfigured;
	const country = o.project.brief.countryCodes[0] || 'EG';
	const link = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${country}&q=${encodeURIComponent(term)}`;
	const LABELS = [['hook', L('بيشد إزاي', 'How it hooks')], ['promise', L('بيوعد بإيه', 'What it promises')], ['proof', L('دليله', 'Its proof')], ['weakness', L('نقطة ضعفه', 'Its weak point')], ['idea_for_us', L('فكرة ليك', 'An idea for you')]];
	return (
		<Panel title={L('إعلانات المنافسين', 'Competitor ads')} hint={L('افتح مكتبة إعلانات ميتا، واختار إعلان عجبك، والصق نصه هنا. إحنا مش بنسحب الإعلانات تلقائي، لأن ميتا مش بتسمح بده لإعلانات منطقتنا.', 'Open Meta\'s Ad Library, pick an ad you like, and paste its text here. We do not pull ads automatically, because Meta does not allow that for ads in this region.')}>
			<div className="flex flex-wrap items-end gap-3">
				<div className="min-w-48 flex-1"><Field label={L('كلمة البحث', 'Search words')}>{id => <Input id={id} value={term} onChange={e => setTerm(e.target.value)} />}</Field></div>
				<Out href={link} className="min-h-11">{L('افتح المكتبة', 'Open the library')}</Out>
			</div>
			<div className="mt-4 space-y-3">
				<Field label={L('نص الإعلان', 'Ad text')}>{id => <Area id={id} value={text} maxLength={8000} onChange={e => setText(e.target.value)} />}</Field>
				{analyse ? (
					<Btn busy={act.isPending} disabled={text.trim().length < 20} onClick={() => act.mutate({ path: 'research/analyse-ad', body: { text } }, { onSuccess: setResult })}>{L('حلّل الإعلان', 'Analyse the ad')}</Btn>
				) : (
					<Btn icon={Save} busy={act.isPending} disabled={!text.trim()} onClick={() => act.mutate({ path: 'research', body: { kind: 'competitor', title: L(`إعلان منافس: ${text.trim().slice(0, 60)}`, `Competitor ad: ${text.trim().slice(0, 60)}`), body: text.trim(), source_url: '' }, success: L('اتحفظ في البحث', 'Saved to research') }, { onSuccess: () => setText('') })}>{L('احفظه في البحث', 'Save it to research')}</Btn>
				)}
				{result && <dl className="space-y-3 rounded-xl bg-muted p-4 text-sm leading-6">{LABELS.map(([k, l]) => <div key={k}><dt className="font-semibold">{l}</dt><dd>{result[k]}</dd></div>)}</dl>}
			</div>
		</Panel>
	);
}

export default function Project({ o, go, job }) {
	return (
		<>
			<div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
				<Questions o={o} />
				<Calculator o={o} go={go} />
			</div>
			<Research o={o} job={job} />
			<AdLibrary o={o} />
		</>
	);
}
